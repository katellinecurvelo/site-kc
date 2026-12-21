# Site da KC Consultoria em Gestão

Site estático publicado no GitHub Pages em https://www.consultoriakc.com.

## Como funciona

- `estatico/`: CSS, JavaScript, imagens, fontes e vídeo, copiados sem alteração.
- `gerador/gerar.py`: monta todas as páginas em `_site/`: início em português e inglês, blog, um arquivo por artigo, 404, `sitemap.xml` e `robots.txt`.
- `gerador/contentful.py`: busca os artigos do blog no Contentful (tipo `blockPost`, os mesmos campos e blocos de antes) usando a chave `CONTENTFUL_TOKEN`. Sem a chave, usa `gerador/artigos-reserva.json`, com os 11 artigos publicados até 18/12/2026.
- `.github/workflows/publicar.yml`: gera e publica o site sempre que algo muda no repositório, de hora em hora e quando o Contentful avisa que um artigo foi publicado.

Os artigos mantêm os endereços de antes (`/blog/<slug>`). O título e a descrição de cada artigo no Google vêm dos campos `seoTitle` e `seoDescription` do Contentful.

## Configuração no GitHub

- Settings → Pages → Source: **GitHub Actions**. Custom domain: `www.consultoriakc.com`.
- Settings → Secrets and variables → Actions → Secrets: `CONTENTFUL_TOKEN` (chave da Content Delivery API, só leitura).
- Opcional, em Variables: `CONTENTFUL_SPACE_ID` (o padrão já é o espaço da KC).

## Testar no computador

Precisa do Python 3.10 ou mais novo, sem nenhuma instalação extra.

```
python gerador/gerar.py
```

As páginas ficam em `_site/`. Para ler artigos do Contentful no teste, defina antes a variável `CONTENTFUL_TOKEN`.

## Para mudar textos

Os textos da página inicial (português e inglês) ficam no dicionário `T` no começo de `gerador/gerar.py`. Depois de editar, é só salvar no GitHub: o site é publicado sozinho em cerca de dois minutos.
