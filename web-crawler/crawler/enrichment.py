"""Offline LGU coverage and enrichment review. Never produces publishable records."""
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

from .build import write_csv
from .runs import ROOT, STAGING, file_sha256, read_json, write_json
from .verify import staleness


FIELDS = ('name', 'classification', 'population_2024', 'population_2020',
          'income_classification', 'city_class', 'barangay_count',
          'legislative_district', 'land_area_ha', 'website', 'facebook',
          'address', 'contact', 'coordinates')


def index_records(records):
    indexed = {}
    for row in records:
        code = row.get('psgc')
        if not isinstance(code, str) or not re.fullmatch(r'\d{10}', code):
            raise ValueError(f'invalid PSGC: {code!r}')
        if code in indexed:
            raise ValueError(f'duplicate PSGC: {code}')
        indexed[code] = row
    return indexed


def export_review(run_path, target=None):
    run_path = Path(run_path).resolve()
    target = Path(target or STAGING / 'lgu-review' / datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')).resolve()
    if not target.is_relative_to(STAGING.resolve()) or target.exists():
        raise ValueError('Use a fresh directory beneath data/staging/web-crawler')
    if target.is_relative_to(run_path):
        raise ValueError('Review must not be written inside the source run')
    production_path = ROOT / 'data/production/lgus.json'
    inputs = [production_path, run_path / 'manifest.json',
              run_path / 'output/pangasinan_lgus.json',
              run_path / 'output/inconsistencies.json', run_path / 'output/build.json']
    verification = run_path / 'verification.json'
    if verification.is_file():
        inputs.append(verification)
    before = {str(p): file_sha256(p) for p in inputs}
    manifest, saved, inconsistencies, build = [read_json(p) for p in inputs[1:5]]
    for path in inputs[2:4]:
        if build.get('files', {}).get(path.name) != before[str(path)]:
            raise ValueError(f'Output does not match saved build: {path.name}')
    if saved.get('run_id') != manifest.get('run_id'):
        raise ValueError('Run/output identity mismatch')
    production = index_records(read_json(production_path))
    candidates = index_records(saved['records'])
    issues = inconsistencies['issues']
    counts, rows, coverage = Counter(), [], []
    for code in sorted(production.keys() | candidates.keys()):
        current, candidate = production.get(code), candidates.get(code)
        match = 'matched' if current and candidate else 'production_only' if current else 'crawler_only'
        counts[match] += 1
        comparisons = {}
        for field in dict.fromkeys([*FIELDS, *(k for k, v in (candidate or {}).items()
                                                if isinstance(v, dict) and 'value' in v)]):
            incoming = (candidate or {}).get(field)
            incoming = incoming if isinstance(incoming, dict) and 'value' in incoming else {
                'value': None, 'missing_reason': 'field_not_in_saved_output' if candidate else 'lgu_not_in_saved_output'}
            key, comparable = field, True
            if field.startswith('population_'):
                year = field.rsplit('_', 1)[1]
                key = 'population'
                comparable = bool(current and str(current.get('reporting_period')) == year)
            existing = (current or {}).get(key) if comparable else None
            if incoming['value'] is None:
                status = 'missing'
            elif not current:
                status = 'unmatched'
            elif current.get('publication_status') != 'approved' or current.get('is_mock') is not False:
                status = 'production_not_approved'
            elif not comparable:
                status = 'reference_period_not_comparable'
            elif existing is None:
                status = 'enrichment_candidate'
            elif type(existing) is type(incoming['value']) and existing == incoming['value']:
                status = 'same'
            else:
                status = 'conflict'
            counts[status] += 1
            comparisons[field] = {'status': status, 'production_field': key,
                                  'production_value': existing, 'candidate': incoming,
                                  'production_reference_period': (current or {}).get('reporting_period')}
            coverage.append({'psgc': code, 'match': match, 'field': field, 'status': status,
                             'production_value': existing, 'candidate': incoming})
        rows.append({'psgc': code, 'match': match, 'review_status': 'pending',
                     'production_record': current, 'crawler_record': candidate,
                     'fields': comparisons,
                     'source_conflicts': [issue for issue in issues if issue.get('psgc') == code]})
    if before != {str(p): file_sha256(p) for p in inputs}:
        raise ValueError('Inputs changed during review')
    report = {'schema_version': 1, 'run_id': manifest['run_id'], 'review_status': 'pending',
              'publication_status': 'not_approved', 'fresh_acquisition': False,
              'inputs': before, 'inputs_unchanged': True, 'summary': dict(counts),
              'source_manifest': manifest, 'source_metadata': {k: v for k, v in saved.items() if k != 'records'},
              'verification': read_json(verification) if verification.is_file() else None,
              'verification_currency': staleness(run_path),
              'limitations': ['Comparison is not evidence verification or publication approval.',
                              'Population comparison uses reporting year only; exact reference dates require review.',
                              'Only the production LGU registry is compared; related profile datasets are not merged.',
                              'All source issues are retained, including issues without an LGU PSGC.'],
              'source_issues': issues, 'records': rows}
    target.mkdir(parents=True)
    write_json(target / 'lgu_enrichment_review.json', report)
    write_csv(target / 'lgu_coverage.csv', coverage,
              ['psgc', 'match', 'field', 'status', 'production_value', 'candidate'])
    (target / 'review.txt').write_text(
        'LGU enrichment review - NOT APPROVED\nRun: ' + str(manifest['run_id']) + '\n' +
        '\n'.join(f'{key}: {value}' for key, value in sorted(counts.items())) +
        '\n\n' + '\n'.join(report['limitations']) + '\n', encoding='utf-8')
    return {'run_id': manifest['run_id'], 'target': str(target), 'review_status': 'pending',
            'publication_status': 'not_approved', 'inputs_unchanged': True, 'summary': dict(counts)}
