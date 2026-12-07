def organization(config):
    url = config["site_url"].rstrip("/")
    return {"@context": "https://schema.org", "@type": "Organization", "@id": url + "/#organization", "name": config["publisher_name"], "url": url + "/", "logo": {"@type": "ImageObject", "url": url + "/logo.svg"}, "sameAs": [config["github_url"], *config.get("social_links", [])]}


def website(config):
    url = config["site_url"].rstrip("/")
    return {"@context": "https://schema.org", "@type": "WebSite", "@id": url + "/#website", "name": config["site_name"], "url": url + "/", "description": config["site_description"], "inLanguage": config["language"], "publisher": {"@id": url + "/#organization"}}


def page(config, meta, route, *, collection=False, about=False):
    url = config["site_url"].rstrip("/")
    kind = "AboutPage" if about else "CollectionPage" if collection else "WebPage"
    return {"@context": "https://schema.org", "@type": kind, "@id": url + "/" + route.lstrip("/") + "#webpage", "url": url + "/" + route.lstrip("/"), "name": meta["title"], "description": meta["description"], "isPartOf": {"@id": url + "/#website"}, "publisher": {"@id": url + "/#organization"}, "inLanguage": config["language"]}


def lgu(config, meta, route, record):
    data = page(config, meta, route)
    data["about"] = {"@type": "AdministrativeArea", "name": record["name"], "containedInPlace": {"@type": "AdministrativeArea", "name": "Pangasinan", "identifier": "0105500000"}}
    data["mainEntity"] = {"@type": "Place", "name": record["name"], "identifier": record.get("psgc"), "additionalProperty": [{"@type": "PropertyValue", "name": "classification", "value": record.get("classification")}, {"@type": "PropertyValue", "name": "population reference", "value": record.get("population_reference_date")}]}
    return data
