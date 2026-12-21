"""Lê os artigos do blog no Contentful (tipo blockPost) e devolve cada um pronto para a página.

Sem a chave CONTENTFUL_TOKEN, usa artigos-reserva.json (os 11 artigos publicados até 18/12/2026),
para o site poder subir antes da chave ser cadastrada. Com a chave, qualquer erro interrompe a
publicação, e o site que já está no ar continua como estava.
Só usa a biblioteca padrão do Python."""
import html, json, os, pathlib, sys, urllib.parse, urllib.request

AQUI = pathlib.Path(__file__).resolve().parent
ESPACO = os.environ.get("CONTENTFUL_SPACE_ID") or "s19qqusz3xp3"
AMBIENTE = os.environ.get("CONTENTFUL_ENVIRONMENT") or "master"


def _url_asset(a):
    u = (((a or {}).get("fields") or {}).get("file") or {}).get("url") or ""
    return ("https:" + u) if u.startswith("//") else u


def _resolver(dados):
    """Troca os links {"sys": {"type": "Link"}} pelas entradas e imagens que vieram em includes."""
    mapa = {}
    for e in dados.get("items", []) + dados.get("includes", {}).get("Entry", []):
        mapa[("Entry", e["sys"]["id"])] = e
    for a in dados.get("includes", {}).get("Asset", []):
        mapa[("Asset", a["sys"]["id"])] = a

    def r(v, prof=0):
        if prof > 12:
            return None
        if isinstance(v, dict):
            s = v.get("sys") or {}
            if s.get("type") == "Link":
                alvo = mapa.get((s.get("linkType"), s.get("id")))
                return r(alvo, prof + 1) if alvo else None
            if "nodeType" in v:  # rich text: resolve só os alvos dos nós embutidos
                novo = dict(v)
                if "data" in v and isinstance(v["data"], dict) and "target" in v["data"]:
                    novo["data"] = dict(v["data"], target=r(v["data"]["target"], prof + 1))
                if "content" in v:
                    novo["content"] = [r(c, prof) for c in v["content"]]
                return novo
            if "fields" in v:
                return {k: (r(x, prof + 1) if k == "fields" else x) for k, x in v.items()}
            # relatedPosts não é usado nas páginas e cria voltas entre artigos
            return {k: r(x, prof) for k, x in v.items() if k != "relatedPosts"}
        if isinstance(v, list):
            return [x for x in (r(i, prof) for i in v) if x is not None]
        return v
    return r


# ——— rich text (mesmas regras padrão do @contentful/rich-text-html-renderer) ———
_MARCAS = {"bold": "b", "italic": "i", "underline": "u", "code": "code", "superscript": "sup", "subscript": "sub", "strikethrough": "s"}
_BLOCOS = {"paragraph": "p", "heading-1": "h2", "heading-2": "h2", "heading-3": "h3", "heading-4": "h4", "heading-5": "h5", "heading-6": "h6",
           "unordered-list": "ul", "ordered-list": "ol", "list-item": "li", "blockquote": "blockquote",
           "table": "table", "table-row": "tr", "table-cell": "td", "table-header-cell": "th"}


def texto_rico(no, link_artigo):
    if not isinstance(no, dict):
        return ""
    t = no.get("nodeType")
    filhos = lambda: "".join(texto_rico(c, link_artigo) for c in no.get("content") or [])
    if t == "document":
        return filhos()
    if t == "text":
        s = html.escape(no.get("value", ""), quote=False)
        for m in no.get("marks") or []:
            tag = _MARCAS.get(m.get("type"))
            if tag:
                s = f"<{tag}>{s}</{tag}>"
        return s
    if t == "hr":
        return "<hr>"
    if t == "table":
        return f'<div class="tabela"><table><tbody>{filhos()}</tbody></table></div>'
    if t in _BLOCOS:
        tag = _BLOCOS[t]
        return f"<{tag}>{filhos()}</{tag}>"
    alvo = (no.get("data") or {}).get("target")
    if t == "hyperlink":
        u = html.escape((no.get("data") or {}).get("uri", ""))
        fora = "" if u.startswith(("/", "#", "https://www.consultoriakc.com", "mailto:", "tel:")) else ' target="_blank" rel="noopener"'
        return f'<a href="{u}"{fora}>{filhos()}</a>'
    if t == "entry-hyperlink":
        slug = (((alvo or {}).get("fields")) or {}).get("slug")
        return f'<a href="{link_artigo(slug)}">{filhos()}</a>' if slug else filhos()
    if t == "asset-hyperlink":
        return f'<a href="{html.escape(_url_asset(alvo))}" target="_blank" rel="noopener">{filhos()}</a>'
    if t == "embedded-asset-block":
        u = _url_asset(alvo)
        alt = html.escape(((alvo or {}).get("fields") or {}).get("title") or "")
        return f'<figure><img src="{html.escape(u)}?w=1600&amp;fm=webp&amp;q=80" alt="{alt}" loading="lazy"></figure>' if u else ""
    if t == "embedded-entry-block":
        return bloco(alvo, link_artigo) if alvo else ""
    if t in ("embedded-entry-inline", "embedded-resource-block", "embedded-resource-inline"):
        return ""
    return filhos()


# ——— blocos do artigo (os 6 tipos que o site antigo exibe) ———
def bloco(b, link_artigo):
    tipo = (((b or {}).get("sys") or {}).get("contentType") or {}).get("sys", {}).get("id")
    f = (b or {}).get("fields") or {}
    e = lambda s: html.escape(str(s or ""))
    if tipo == "blockText":
        return texto_rico(f.get("text"), link_artigo)
    if tipo == "blockRichText":
        return texto_rico(f.get("content"), link_artigo)
    if tipo == "blockImage":
        u = _url_asset(f.get("image"))
        if not u:
            return ""
        alt = f.get("caption") or ((f.get("image") or {}).get("fields") or {}).get("title") or ""
        leg = f'<figcaption>{e(f.get("caption"))}</figcaption>' if f.get("caption") else ""
        return f'<figure><img src="{e(u)}?w=1600&amp;fm=webp&amp;q=80" alt="{e(alt)}" loading="lazy">{leg}</figure>'
    if tipo == "blockQuote":
        fonte = f'<cite>{e(f.get("quoteSource"))}</cite>' if f.get("quoteSource") else ""
        return f'<blockquote class="citacao"><p>{e(f.get("text"))}</p>{fonte}</blockquote>'
    if tipo == "blockHero":
        img = _url_asset(f.get("image"))
        bt = (f'<a class="botao" href="{e(f.get("ctaUrl"))}" target="_blank" rel="noopener">{e(f.get("ctaText"))}</a>'
              if f.get("ctaUrl") and f.get("ctaText") else "")
        im = f'<img src="{e(img)}?w=1200&amp;fm=webp&amp;q=80" alt="{e(f.get("title"))}" loading="lazy">' if img else ""
        return f'<div class="post-destaque"><div><h2>{e(f.get("title"))}</h2><p>{e(f.get("subtitle"))}</p>{bt}</div>{im}</div>'
    if tipo == "blockCards":
        itens = ""
        for it in f.get("items") or []:
            fi = (it or {}).get("fields") or {}
            u = _url_asset(fi.get("image"))
            im = f'<img src="{e(u)}?w=800&amp;fm=webp&amp;q=80" alt="" loading="lazy">' if u else ""
            itens += f'<li>{im}<h3>{e(fi.get("title"))}</h3><p>{e(fi.get("description"))}</p></li>'
        tit = f'<h2>{e(f.get("title"))}</h2>' if f.get("title") else ""
        return f'<div class="post-cards">{tit}<ul>{itens}</ul></div>'
    return ""


def _buscar(token):
    itens, incl_e, incl_a, pulo = [], [], [], 0
    while True:
        q = urllib.parse.urlencode({"content_type": "blockPost", "order": "-fields.date", "include": 10, "limit": 100, "skip": pulo})
        req = urllib.request.Request(f"https://cdn.contentful.com/spaces/{ESPACO}/environments/{AMBIENTE}/entries?{q}",
                                     headers={"Authorization": f"Bearer {token}"})
        with urllib.request.urlopen(req, timeout=60) as resp:
            d = json.load(resp)
        itens += d.get("items", [])
        incl_e += d.get("includes", {}).get("Entry", [])
        incl_a += d.get("includes", {}).get("Asset", [])
        pulo += 100
        if pulo >= d.get("total", 0):
            return {"items": itens, "includes": {"Entry": incl_e, "Asset": incl_a}}


def de_resposta(dados, link_artigo):
    """Converte a resposta da API (entries de blockPost) nos artigos usados pelas páginas."""
    r = _resolver(dados)
    posts = []
    for item in dados.get("items", []):
        it = r(item)
        f = it.get("fields") or {}
        if not f.get("slug") or not f.get("title"):
            continue
        blocos = f.get("blocks") or []
        corpo = "".join(bloco(b, link_artigo) for b in blocos) if blocos else texto_rico(f.get("content"), link_artigo)
        data = str(f.get("date") or it["sys"].get("createdAt") or "")[:10]
        posts.append(dict(
            slug=f["slug"], titulo=f["title"], seo_titulo=f.get("seoTitle") or "",
            desc=f.get("seoDescription") or f.get("description") or f.get("previewText") or "",
            pub=data, atualizado=str(it["sys"].get("updatedAt") or data)[:10],
            img=_url_asset(f.get("image")), autor=f.get("author") or "Equipe KC", corpo=corpo))
    posts.sort(key=lambda p: p["pub"], reverse=True)
    return posts


def artigos(link_artigo):
    token = os.environ.get("CONTENTFUL_TOKEN", "").strip()
    if not token:
        print("AVISO: sem CONTENTFUL_TOKEN; usando os 11 artigos de artigos-reserva.json.", file=sys.stderr)
        return json.loads((AQUI / "artigos-reserva.json").read_text(encoding="utf-8")), "reserva"
    posts = de_resposta(_buscar(token), link_artigo)
    if not posts:
        sys.exit("ERRO: o Contentful não devolveu nenhum artigo. Nada foi publicado.")
    return posts, "contentful"
