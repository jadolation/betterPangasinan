"""Offline saved-output fixtures: no live source or production writes."""
import json

import pytest

from crawler import cli, enrichment, runs
from crawler.runs import file_sha256, write_json


@pytest.fixture
def saved_run(tmp_path, monkeypatch):
    root = tmp_path / 'repo'
    staging = root / 'data/staging/web-crawler'
    run = staging / 'runs/fixture'
    (run / 'output').mkdir(parents=True)
    (root / 'data/production').mkdir(parents=True)
    monkeypatch.setattr(enrichment, 'ROOT', root)
    monkeypatch.setattr(enrichment, 'STAGING', staging)
    monkeypatch.setattr(runs, 'RUNS', staging / 'runs')
    production = [{'psgc': '0105501000', 'name': 'Agno', 'population': 42,
                   'reporting_period': '2024', 'publication_status': 'approved', 'is_mock': False},
                  {'psgc': '0105502000', 'name': 'Production only'}]
    write_json(root / 'data/production/lgus.json', production)
    field = lambda value, **extra: {'value': value, 'evidence': {'quote': 'fixture'}, **extra}
    records = [{'psgc': '0105501000', 'name': field('Agno'), 'population_2024': field(43),
                'population_2020': field(40), 'website': field('https://example.invalid'),
                'address': {'value': None, 'missing_reason': 'not_captured'},
                'coordinates': field({'lat': 16, 'lon': 120}, requires_review=True, official_source=False)},
               {'psgc': '0105503000', 'name': field('Crawler only')}]
    write_json(run / 'manifest.json', {'run_id': 'fixture', 'synthetic_test_data': True, 'evidence': []})
    write_json(run / 'output/pangasinan_lgus.json', {'run_id': 'fixture', 'records': records})
    write_json(run / 'output/inconsistencies.json', {'issues': [
        {'psgc': '0105501000', 'type': 'fixture_conflict'}, {'type': 'unmatched_page'}]})
    seal(run)
    return root, staging, run


def seal(run):
    write_json(run / 'output/build.json', {'files': {name: file_sha256(run / 'output' / name)
               for name in ('pangasinan_lgus.json', 'inconsistencies.json')}})


def test_review_preserves_evidence_gaps_conflicts_and_inputs(saved_run):
    root, staging, run = saved_run
    before = {p: file_sha256(p) for p in root.rglob('*.json')}
    target = staging / 'review'
    result = enrichment.export_review(run, target)
    report = json.loads((target / 'lgu_enrichment_review.json').read_text())
    assert result['publication_status'] == 'not_approved'
    assert report['review_status'] == 'pending' and not report['fresh_acquisition']
    assert report['verification'] is None
    assert report['verification_currency'] == 'unverified'
    assert report['source_manifest']['synthetic_test_data']
    fields = report['records'][0]['fields']
    assert fields['name']['status'] == 'same'
    assert fields['population_2024']['status'] == 'conflict'
    assert fields['population_2024']['production_value'] == 42
    assert fields['population_2020']['status'] == 'reference_period_not_comparable'
    assert fields['website']['status'] == 'enrichment_candidate'
    assert fields['address']['candidate']['missing_reason'] == 'not_captured'
    assert fields['coordinates']['candidate']['official_source'] is False
    assert fields['coordinates']['candidate']['requires_review'] is True
    assert report['records'][0]['source_conflicts'][0]['type'] == 'fixture_conflict'
    assert len(report['source_issues']) == 2
    assert result['summary']['matched'] == 1
    assert result['summary']['production_only'] == 1
    assert result['summary']['crawler_only'] == 1
    assert (target / 'lgu_coverage.csv').is_file()
    assert 'NOT APPROVED' in (target / 'review.txt').read_text()
    assert before == {p: file_sha256(p) for p in before}


@pytest.mark.parametrize('change', ['duplicate', 'invalid_psgc', 'changed_output', 'wrong_run'])
def test_invalid_saved_outputs_fail_before_writing(saved_run, change):
    _, staging, run = saved_run
    path = run / 'output/pangasinan_lgus.json'
    saved = json.loads(path.read_text())
    if change == 'duplicate':
        saved['records'].append(saved['records'][0])
    elif change == 'invalid_psgc':
        saved['records'][0]['psgc'] = 105501000
    elif change == 'wrong_run':
        saved['run_id'] = 'other'
    else:
        saved['records'][0]['name']['value'] = 'Changed'
    write_json(path, saved)
    if change != 'changed_output':
        seal(run)
    with pytest.raises(ValueError):
        enrichment.export_review(run, staging / 'review')
    assert not (staging / 'review').exists()


def test_destinations_and_cli(saved_run, capsys):
    root, staging, run = saved_run
    for target in (root / 'data/production/review', run / 'review', staging):
        with pytest.raises(ValueError):
            enrichment.export_review(run, target)
    assert cli.main(['lgu-review', 'fixture', '--target', str(staging / 'cli-review')]) == 0
    assert json.loads(capsys.readouterr().out)['review_status'] == 'pending'
    assert cli.main(['lgu-review', 'missing']) == 1
    assert json.loads(capsys.readouterr().out)['review_status'] == 'failed'


def test_zero_and_unapproved_production_are_not_enrichment(saved_run):
    root, staging, run = saved_run
    path = root / 'data/production/lgus.json'
    records = json.loads(path.read_text())
    records[0]['population'] = 0
    write_json(path, records)
    enrichment.export_review(run, staging / 'zero')
    report = json.loads((staging / 'zero/lgu_enrichment_review.json').read_text())
    assert report['records'][0]['fields']['population_2024']['production_value'] == 0
    assert report['records'][0]['fields']['population_2024']['status'] == 'conflict'
    records[0]['publication_status'] = 'pending'
    write_json(path, records)
    enrichment.export_review(run, staging / 'pending')
    report = json.loads((staging / 'pending/lgu_enrichment_review.json').read_text())
    assert report['records'][0]['fields']['website']['status'] == 'production_not_approved'


def test_stale_verification_is_not_treated_as_current(saved_run):
    _, staging, run = saved_run
    write_json(run / 'verification.json', {'manifest_sha256': 'old', 'outputs': {},
                                          'validation_status': 'passed'})
    enrichment.export_review(run, staging / 'stale')
    report = json.loads((staging / 'stale/lgu_enrichment_review.json').read_text())
    assert report['verification_currency'] == 'stale'
    assert report['publication_status'] == 'not_approved'
