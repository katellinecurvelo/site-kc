"""Gera o site da KC Consultoria em Gestão em _site/, pronto para o GitHub Pages.

Uso: python gerador/gerar.py
- Copia estatico/ (CSS, JS, imagens, fontes, vídeo) para _site/.
- Escreve as páginas: início (PT e EN), blog, um arquivo por artigo, 404, sitemap.xml e robots.txt.
- Os artigos vêm do Contentful quando a variável CONTENTFUL_TOKEN existe (ver contentful.py).
Só usa a biblioteca padrão do Python 3.10 ou mais novo."""
import datetime, hashlib, html, json, os, pathlib, re, shutil, sys

R = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(R / "gerador"))
import contentful

SITE = "https://www.consultoriakc.com/"
OUT = R / "_site"
if OUT.exists():
    shutil.rmtree(OUT)
shutil.copytree(R / "estatico", OUT)
(OUT / ".nojekyll").write_text("", encoding="utf-8")
OG_IMG = SITE + "assets/img/og-kc.jpg"
ZAP = "https://wa.me/5511915208337"
KCEA = "https://kcea.app"
VIAFOTO = "https://www.viafoto.com.br/novo-olhar-rh"
FACE = "https://www.facebook.com/people/KC-Assessoria-Consultoria-Executiva/61554978480785/"
LINKEDIN = "https://www.linkedin.com/company/consultoriakc/"
INSTA = "https://www.instagram.com/consultoriakc_/"
EMAIL = "contato@consultoriakc.com"

SOBRE_IMG = {n: f"sobre-{n}.webp" for n in ("consultoria", "assessoria", "treinamentos")}

VER_CSS = hashlib.sha1((OUT / "css/kc.css").read_bytes()).hexdigest()[:8]
VER_JS = hashlib.sha1((OUT / "js/kc.js").read_bytes()).hexdigest()[:8]

SETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
FORA = '<svg class="seta-fora" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>'
DESCE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
ESQ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>'
ZAP_SVG = re.sub(r"<title>.*?</title>", "", (OUT / "assets/img/whatsapp.svg").read_text(encoding="utf-8")).replace('role="img" ', 'aria-hidden="true" ')

CLIENTES = [("kpmg", "KPMG", ""), ("abbt", "ABBT", ""), ("voith", "Voith", ""), ("abrapch", "ABRAPCH", "alto"), ("armonye", "Armonye", "alto"),
            ("bbce", "BBCE", ""), ("bizm", "BIZM", "alto"), ("g2c", "G2C", "alto"), ("secheron", "Sécheron", "alto"), ("ifl", "IFL", "alto"),
            ("instituto-mineiro", "Instituto Mineiro de Cirurgia Plástica", "torre"), ("unither", "Unither Pharmaceuticals", "alto"),
            ("paluama", "Paluama", ""), ("procsy", "Procsy", ""), ("wayon", "Wayon", "alto"), ("pyramid", "Pyramid Flooring", ""),
            ("simple-agency", "Simple Marketing Agency", "")]

# ——— textos ———
T = {
"pt": dict(
  lang="pt-BR", og="pt_BR", casa="", outra="en/", titulo="KC Consultoria em Gestão",
  desc="Impulsionamos a eficiência operacional e o crescimento dos seus negócios, transformando desafios em oportunidades através da organização.",
  pular="Ir para o conteúdo", menu_sobre="Sobre nós", sub=["Atuação", "Clientes", "Depoimentos", "Quem conduz"],
  menu_assessoria="Assessoria Executiva", menu_trein="Treinamentos Corporativos", menu_cont="Conteúdos", conversa="Inicie uma conversa",
  abrir_menu="Abrir menu", idioma_rotulo="Idioma", fora=" (abre em outro site)",
  zap_msg="Olá! Vim pelo site e quero iniciar uma conversa com a KC.",
  slides=[
    dict(id="inicio", aba="Início", selo="Consultoria em Gestão", h="Transformamos desafios em oportunidades através da organização.",
         sub="Impulsionamos a eficiência operacional e o crescimento dos seus negócios."),
    dict(id="planejamento", aba="Planejamento Estratégico", selo="Planejamento Estratégico", h="Da estratégia à rotina da operação.",
         sub="Objetivos desdobrados em metas, indicadores e planos de ação que a empresa consegue acompanhar.", cta="Quero planejar com a KC",
         msg="Olá! Quero conversar sobre Planejamento Estratégico."),
    dict(id="processos", aba="Gestão de Processos", selo="Gestão de Processos", h="Excelência operacional por meio da análise profunda de processos.",
         sub="Somos especializados em identificar oportunidades de melhoria e implementar soluções sob medida para impulsionar o desempenho da sua empresa.",
         cta="Quero melhorar meus processos", msg="Olá! Quero conversar sobre Gestão de Processos."),
    dict(id="pmo", aba="PMO as a Service", selo="PMO as a Service", h="A estrutura de um escritório de projetos, sem montar um.",
         sub="Profissionais alocados na sua empresa, selecionados e supervisionados pela KC, para manter o padrão, os prazos e os valores da casa.",
         cta="Quero conhecer o PMO", msg="Olá! Quero conversar sobre PMO as a Service."),
    dict(id="diagnostico", aba="Diagnóstico de Gestão", selo="Diagnóstico de Gestão", h="Antes de qualquer solução, entender.",
         sub="Um diagnóstico completo de processos, pessoas, tecnologias, áreas críticas e oportunidades, para saber por onde começar.",
         cta="Quero um diagnóstico GRATUITO!", msg="Olá! Quero solicitar o Diagnóstico de Gestão gratuito."),
    dict(id="treinamentos", aba="Treinamentos Corporativos", selo="Treinamentos Corporativos", h="Um novo olhar para a gestão de pessoas.",
         sub="Treinamentos vivenciais que usam a fotografia para desenvolver liderança, cultura e resultado. Para líderes, gestores e equipes de todas as áreas.",
         cta="Conheça a experiência"),
  ],
  parceria="Parceiros nesse projeto", anterior="Slide anterior", proximo="Próximo slide", abas_rotulo="Slides da abertura",
  sobre_rot="Sobre nós", sobre_h="Somos uma consultoria especializada em Gestão de Negócios.",
  sobre_lead="Somos uma consultoria especializada em <b>Gestão de Negócios</b>, estruturada sobre três pilares de atuação: <b>Consultoria em Gestão, Assessoria Executiva e Treinamentos Corporativos</b>.",
  cap=[
    dict(img="consultoria", q="O centro do nosso trabalho", h="Consultoria em Gestão", p=[
      "Na <b>Consultoria em Gestão</b>, transformamos a forma como empresas organizam e conduzem seus negócios. Atuamos na estruturação de processos, gestão de rotinas e apoio estratégico para que líderes e equipes tenham mais clareza, eficiência e resultados sustentáveis.",
      "Começamos com um diagnóstico completo da empresa e seguimos com planejamento estratégico, revisão de processos, estruturação organizacional e apoio estratégico nas diversas áreas do seu negócio. Quando o cliente precisa de estrutura para os projetos, oferecemos o PMO as a Service."]),
    dict(img="assessoria", q="Desde 2026, KCEA", h="Assessoria Executiva", p=[
      "Na <b>Assessoria Executiva</b>, atuamos lado a lado com gestores e empreendedores, oferecendo suporte estratégico e operacional de alto nível. Com atuação técnica, analítica e confidencial, garantimos que líderes tenham tempo para focar no crescimento do negócio, enquanto cuidamos da organização, priorização e execução das demandas operacionais."],
      ev=["Em 2026, a KC transformou essa atuação na <b>KCEA</b>, a primeira plataforma de matchmaking executivo. O mercado trata a contratação de uma assessoria executiva como recrutamento comum: preencher a vaga. A KCEA une tecnologia e curadoria humana para conectar executivos e empresas a profissionais com aderência técnica, comportamental e cultural, e acompanha a relação depois da contratação.",
          "Para as assessoras, oferece trilhas de desenvolvimento, comunidade e ferramentas que organizam a rotina. O resultado é uma contratação mais segura para a empresa e uma profissão mais valorizada."],
      elo=("Conheça mais", KCEA)),
    dict(img="treinamentos", q="Em parceria", h="Treinamentos Corporativos", p=[
      "Nos <b>Treinamentos Corporativos</b>, capacitamos equipes de forma personalizada, prática e interativa. Hoje, os treinamentos da KC são feitos exclusivamente pela parceria entre KC, MoveOn e Instituto ViaFoto: experiências vivenciais que usam a fotografia para desenvolver liderança, cultura e resultado."],
      elo=("Conheça a experiência", VIAFOTO)),
  ],
  cresceu="Nossos pilares", frentes_rotulo="Os três pilares da KC", frentes_dica="Toque em cada pilar",
  cli_cta_t="A próxima pode ser a sua empresa.",
  at_rot="Atuação", at_h="Movidos por propósito, excelência e resultados.",
  at_p=["Acreditamos que a cultura certa transforma qualquer processo em resultado. A nossa atuação já passou pelo <strong>Brasil, Estados Unidos, Reino Unido, França e Suíça</strong>, levando excelência em gestão e desenvolvimento humano a diferentes contextos e culturas.",
        "Nosso diferencial está em adaptar soluções à realidade de cada cliente, com métodos práticos que tornam o dia a dia mais organizado e liberam tempo e energia para o que realmente importa: <strong>fazer a empresa crescer</strong>."],
  setores_t="Onde já atuamos",
  setores="Gestão é gestão em qualquer negócio. Já atuamos em setores como mineração, siderurgia, alimentício, moveleiro, sistema de justiça, indústria civil, elétrico, instituição financeira, indústria metalúrgica, benefícios, associações, auditoria, indústria farmacêutica e tecnologia, e levamos o mesmo método a qualquer segmento.",
  setores_seu="Atuamos também no seu.", setores_msg="Olá! Vi no site que a KC atua em qualquer segmento e quero conversar sobre a minha empresa.",
  mapa_alt="Mapa com os países onde a KC já atuou: Brasil, Estados Unidos, Reino Unido, França e Suíça.",
  paises=[("brasil", "Brasil", "d"), ("eua", "Estados Unidos", "d"), ("inglaterra", "Reino Unido", "e"), ("franca", "França", "eb"), ("suica", "Suíça", "d")],
  cli_rot="Clientes", cli_h="Nossos clientes", cli_lead="Cada cliente representa uma oportunidade única de transformar conhecimento em resultado, com propósito e excelência.",
  cli_dica="Arraste para o lado para ver todos", cli_rotulo="Logos dos 17 clientes da KC",
  dep_rot="Depoimentos", dep_h="O que nossos clientes dizem", dep_lead="Temos o privilégio de assessorar e colaborar com empresas e profissionais que buscam excelência e crescimento estratégico.",
  ler_mais="Ler completo", ler_menos="Mostrar menos", dep_ant="Depoimentos anteriores", dep_prox="Próximos depoimentos",
  deps=[
    ("gabriel-melo", "Gabriel Melo", "Fundador, Pyramid Flooring", "Eu sou brasileiro e tenho uma empresa de pisos e construção nos Estados Unidos. Contratei a KC Assessoria &amp; Consultoria Executiva para assessorar a minha empresa, e posso dizer com confiança que eles são simplesmente incríveis! A Katelline, juntamente com a Pamela e toda a equipe (mesmo aqueles com quem eu não tive contato direto, mas sei que trabalham arduamente nos bastidores), fizeram um trabalho maravilhoso. Em poucos meses, transformaram minha empresa da água para o vinho, cuidando de tudo, desde o financeiro até o operacional. A dedicação, competência e profissionalismo deles superaram todas as minhas expectativas. Recomendo a KC Assessoria para qualquer pessoa ou empresa que queira crescer e se organizar de forma eficiente. Muito obrigado a toda a equipe pelo excelente trabalho!"),
    ("andre-brandao", "André Brandão", "Ex-CEO do Fundo de Investimento dos Emirados Árabes, Banco do Brasil e BBCE", "Após poucos meses de árduo trabalho na confecção de gestão dos projetos da BBCE a trabalho ficou concluído e muito bem feito graças ao esforço, conhecimento das plataformas e método de gestão de projetos da Katelline. Parabéns e obrigado."),
    ("salvador-mastroeni", "Salvador Mastroeni", "Diretor Adm. Financeiro", "Kaka Curvelo, liderou como PMO de parte de um complexo projeto de M&amp;A, principalmente relacionado ao capital humano e afins da target com relevamtes interações com os headquarters da compradora e vendedora na Europa. Sua gestão foi sempre construtiva / colaborativa utilizando-se de ferramentas e soluções apropriadas que permitiram resultados tempestivo e acurados. Suas apresentações de status e plano de ações continham um elevado nível de excelência elogiadas pelas partes envolvidas na transação. Aproveito para agradecer sua significa participação no projeto com êxito final, e recomendá-la para oportunidades de alto valor agregado."),
    ("antonio-lemos", "Antonio Lemos", "President", "Kateline é uma profissional super aplicada e engajada ! Sempre disponivel e pronta para ajudar em todas as areas da empresa! Tem uma excelente comunicação em todos os niveis da empresa."),
    ("ivanildo-vila-rubia", "Ivanildo Vila Rubia", "Gerente Executivo", "Katelline é uma ótima profissional, Comprometida com a empresa; Dedicada; Prestativa; Responsável e muito educada."),
  ],
  qc_rot="Quem conduz", qc_h="Quem conduz", qc_lead="A liderança dos nossos consultores.",
  socios=[
    ("katelline-curvelo", "Katelline Curvelo", "Sócia-Fundadora", "Especialista em Gestão de Negócios, com foco em Projetos. Liderou iniciativas complexas em empresas de grande porte, nacionais, internacionais e multinacionais, implementando metodologias de gestão estratégica e estruturando processos que trouxeram mais eficiência e resultados sustentáveis. Tem mais de 16 anos de experiência em Secretariado Executivo, é escritora e palestrante."),
    ("pedro-silva", "Pedro Silva", "Sócio-Consultor", "Especialista em Business Process Management (BPM) e Gestão Empresarial, e palestrante. Atuou como consultor nos setores público e privado, em empresas nacionais e internacionais, transformando processos com BPM, Lean Manufacturing, Six Sigma, TPS, OKR, Agile e outros métodos de gestão e resolução de problemas."),
  ],
  ct_rot="Conteúdos", ct_h="Conteúdos", ct_lead="Fique por dentro das novidades e tendências em gestão empresarial.", ler_artigo="Ler artigo",
  todos="Todos os conteúdos", blog_url="blog/",
  rod_frase="Otimize sua operação e organize sua gestão. Eleve o nível do seu negócio com o nosso apoio.",
  rod_serv="Serviços", serv=[("Gestão de Negócios", "#diagnostico", False), ("PMO as a Service", "#pmo", False), ("Assessoria Executiva", KCEA, True), ("Treinamentos Corporativos", VIAFOTO, True)],
  rod_sobre="Sobre nós", rod_cont="Contato", telefone="Telefone", direitos="© KC Executiva 2026. Todos os direitos reservados.", topo_txt="Voltar ao topo", portal_txt="Área do colaborador",
  nota="",
  zap_rotulo="Conversar pelo WhatsApp",
),
"en": dict(
  lang="en", og="en_US", casa="../", outra="../", titulo="KC Management Consulting",
  desc="We drive operational efficiency and business growth, turning challenges into opportunities through organization.",
  pular="Skip to content", menu_sobre="About us", sub=["Where we work", "Clients", "Testimonials", "Leadership"],
  menu_assessoria="Executive Assistance", menu_trein="Corporate Training", menu_cont="Insights", conversa="Start a conversation",
  abrir_menu="Open menu", idioma_rotulo="Language", fora=" (opens another website)",
  zap_msg="Hello! I found KC through the website and would like to start a conversation.",
  slides=[
    dict(id="inicio", aba="Home", selo="Management Consulting", h="We turn challenges into opportunities through organization.",
         sub="We drive operational efficiency and business growth."),
    dict(id="planejamento", aba="Strategic Planning", selo="Strategic Planning", h="From strategy to the daily operation.",
         sub="Goals broken down into targets, indicators and action plans the company can actually follow.", cta="Plan with KC",
         msg="Hello! I would like to talk about Strategic Planning."),
    dict(id="processos", aba="Process Management", selo="Process Management", h="Operational excellence through in-depth process analysis.",
         sub="We specialize in identifying improvement opportunities and implementing tailored solutions to boost your company's performance.",
         cta="Improve my processes", msg="Hello! I would like to talk about Process Management."),
    dict(id="pmo", aba="PMO as a Service", selo="PMO as a Service", h="A project management office, without building one.",
         sub="Professionals allocated to your company, selected and supervised by KC, to keep your standards, deadlines and values.",
         cta="Discover the PMO", msg="Hello! I would like to talk about PMO as a Service."),
    dict(id="diagnostico", aba="Management Diagnosis", selo="Management Diagnosis", h="Before any solution, we seek to understand.",
         sub="A complete diagnosis of processes, people, technology, critical areas and opportunities, so you know where to start.",
         cta="Request a FREE diagnosis!", msg="Hello! I would like to request the free Management Diagnosis."),
    dict(id="treinamentos", aba="Corporate Training", selo="Corporate Training", h="A new way of looking at people management.",
         sub="Experiential training that uses photography to develop leadership, culture and results. For leaders, managers and teams in every area.",
         cta="Discover the experience"),
  ],
  parceria="Partners in this project", anterior="Previous slide", proximo="Next slide", abas_rotulo="Opening slides",
  sobre_rot="About us", sobre_h="We are a consultancy specialized in Business Management.",
  sobre_lead="We are a consultancy specialized in <b>Business Management</b>, built on three pillars: <b>Management Consulting, Executive Assistance and Corporate Training</b>.",
  cap=[
    dict(img="consultoria", q="The core of our work", h="Management Consulting", p=[
      "In <b>Management Consulting</b>, we transform how companies organize and conduct their businesses. We work on structuring processes, routine management and strategic support so that leaders and teams have more clarity, efficiency and sustainable results.",
      "We start with a complete company diagnosis and move on to strategic planning, process review, organizational structuring and strategic support across the different areas of your business. When a client needs structure for its projects, we offer PMO as a Service."]),
    dict(img="assessoria", q="Since 2026, KCEA", h="Executive Assistance", p=[
      "In <b>Executive Assistance</b>, we work side by side with managers and entrepreneurs, offering high-level strategic and operational support. With technical, analytical and confidential work, we ensure that leaders have time to focus on growing the business, while we take care of the organization, prioritization and execution of operational demands."],
      ev=["In 2026, KC turned this work into <b>KCEA</b>, the first executive matchmaking platform. The market treats hiring an executive assistant as ordinary recruiting: filling a position. KCEA combines technology and human curation to connect executives and companies with professionals who fit technically, behaviorally and culturally, and it follows the relationship after the hire.",
          "For assistants, it offers development tracks, a community and tools that organize their routine. The result is safer hiring for the company and a more valued profession."],
      elo=("Learn more", KCEA)),
    dict(img="treinamentos", q="In partnership", h="Corporate Training", p=[
      "In <b>Corporate Training</b>, we develop teams in a personalized, practical and interactive way. Today, KC's training programs are delivered exclusively through the partnership between KC, MoveOn and Instituto ViaFoto: experiential programs that use photography to develop leadership, culture and results."],
      elo=("Discover the experience", VIAFOTO)),
  ],
  cresceu="Our pillars", frentes_rotulo="KC's three pillars", frentes_dica="Tap each pillar",
  cli_cta_t="Your company could be next.",
  at_rot="Where we work", at_h="Driven by purpose, excellence and results.",
  at_p=["We believe that the right culture transforms any process into results. Our work has already been carried out in <strong>Brazil, the United States, the United Kingdom, France and Switzerland</strong>, bringing excellence in management and human development to different contexts and cultures.",
        "Our differential is adapting solutions to the reality of each client, with practical methods that make everyday work more organized and free up time and energy for what really matters: <strong>making the company grow</strong>."],
  setores_t="Industries we have worked in",
  setores="Management is management in any business. We have worked in industries such as mining, steel, food &amp; beverage, furniture, justice system, civil construction, electrical, financial institutions, metallurgy, benefits, associations, audit, pharmaceuticals and technology, and we bring the same method to any industry.",
  setores_seu="We work in yours too.", setores_msg="Hello! I saw on the website that KC works in any industry and would like to talk about my company.",
  mapa_alt="Map of the countries where KC has worked: Brazil, the United States, the United Kingdom, France and Switzerland.",
  paises=[("brasil", "Brazil", "d"), ("eua", "United States", "d"), ("inglaterra", "United Kingdom", "e"), ("franca", "France", "eb"), ("suica", "Switzerland", "d")],
  cli_rot="Clients", cli_h="Our clients", cli_lead="Each client represents a unique opportunity to turn knowledge into results, with purpose and excellence.",
  cli_dica="Drag sideways to see them all", cli_rotulo="Logos of KC's 17 clients",
  dep_rot="Testimonials", dep_h="What our clients say", dep_lead="We have the privilege of advising and collaborating with companies and professionals seeking excellence and strategic growth.",
  ler_mais="Read more", ler_menos="Show less", dep_ant="Previous testimonials", dep_prox="Next testimonials",
  deps=[
    ("gabriel-melo", "Gabriel Melo", "Founder, Pyramid Flooring", "I am Brazilian and own a flooring and construction company in the United States. I hired KC Assistance &amp; Consulting to assist my company, and I can confidently say they are simply amazing! Katelline, along with Pamela and the entire team (even those I didn't have direct contact with but know work hard behind the scenes), did a wonderful job. In just a few months, they completely transformed my company, taking care of everything from financial to operational matters. Their dedication, competence, and professionalism exceeded all my expectations. I highly recommend KC to anyone or any company looking to grow and organize efficiently. Thank you very much to the entire team for the excellent work!"),
    ("andre-brandao", "André Brandão", "Former CEO of the United Arab Emirates Investment Fund, Banco do Brasil and BBCE", "After a few months of hard work managing BBCE's project management, the work was completed and very well done thanks to Katelline's effort, platform knowledge, and project management method. Congratulations and thank you."),
    ("salvador-mastroeni", "Salvador Mastroeni", "Administrative and Financial Director", "Kaka Curvelo led as PMO of part of a complex M&amp;A project, mainly related to human capital and related issues of the target company, with significant interactions with the headquarters of the buyer and seller in Europe. Her management was always constructive/collaborative, using appropriate tools and solutions that enabled timely and accurate results. Her status presentations and action plans were of a high level of excellence, praised by those involved in the transaction. I take this opportunity to thank her for her significant participation in the successful project and to recommend her for high-value-added opportunities."),
    ("antonio-lemos", "Antonio Lemos", "President", "Katelline is a very dedicated and engaged professional! Always available and ready to help in all areas of the company! She has excellent communication at all company levels."),
    ("ivanildo-vila-rubia", "Ivanildo Vila Rubia", "Executive Manager", "Katelline is an excellent professional, committed to the company; dedicated; helpful; responsible and very polite."),
  ],
  qc_rot="Leadership", qc_h="Who leads", qc_lead="Meet the leaders of our consultants.",
  socios=[
    ("katelline-curvelo", "Katelline Curvelo", "Founding Partner", "Specialist in Business Management, focused on Projects. She has led complex initiatives in large national, international and multinational companies, implementing strategic management methodologies and structuring processes that brought greater efficiency and sustainable results. She has over 16 years of experience as an Executive Secretary, and is a writer and speaker."),
    ("pedro-silva", "Pedro Silva", "Partner-Consultant", "Specialist in Business Process Management (BPM) and Business Management, and speaker. As a consultant, he has worked in the public and private sectors, in national and international companies, transforming processes with BPM, Lean Manufacturing, Six Sigma, TPS, OKR, Agile and other management and problem-solving methods."),
  ],
  ct_rot="Insights", ct_h="Insights", ct_lead="Articles on business management by the KC team (in Portuguese).", ler_artigo="Read article",
  todos="All articles", blog_url="../blog/",
  rod_frase="Optimize your operation and organize your management. Take your business to the next level with our support.",
  rod_serv="Services", serv=[("Business Management", "#diagnostico", False), ("PMO as a Service", "#pmo", False), ("Executive Assistance", KCEA, True), ("Corporate Training", VIAFOTO, True)],
  rod_sobre="About us", rod_cont="Contact", telefone="Phone", direitos="© KC Executiva 2026. All rights reserved.", topo_txt="Back to top", portal_txt="Team area",
  nota="",
  zap_rotulo="Chat on WhatsApp",
),
}
PINOS = {"brasil": (47.86, 78.55), "eua": (17.94, 24.12), "inglaterra": (75.22, 12.71), "franca": (76.68, 15.04), "suica": (79.68, 16.71)}
SLIDE_IMG = {"planejamento": ("slide-planejamento-v10.webp", "64% 50%"), "pmo": ("slide-pmo.webp", "70% 50%"), "processos": ("slide-processos.webp", "58% 50%"), "diagnostico": ("slide-diagnostico-v2.webp", "58% 50%"), "treinamentos": ("slide-treinamentos.webp", "72% 50%")}
SECOES = ["atuacao", "clientes", "depoimentos", "quem-conduz"]

def fora(url, txt, cls="", L=None):
    return f'<a{(" class=%s" % chr(34) + cls + chr(34)) if cls else ""} href="{url}" target="_blank" rel="noopener">{txt}{FORA}<span class="so-leitor">{L["fora"]}</span></a>'

def cabeca(L, r, titulo, desc, extra="", url="", img=None):
    img = img or OG_IMG
    canon = f'<link rel="canonical" href="{url}">\n<meta property="og:url" content="{url}">\n' if url else '<meta name="robots" content="noindex">\n'
    return f'''<!doctype html>
<html lang="{L["lang"]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{titulo}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0a2342">
<meta property="og:type" content="website">
<meta property="og:locale" content="{L["og"]}">
<meta property="og:site_name" content="KC Consultoria em Gestão">
<meta property="og:title" content="{titulo}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{img}">
<meta name="twitter:card" content="summary_large_image">
{canon}<link rel="icon" href="{r}assets/marca/monograma-kc.svg" type="image/svg+xml">
<link rel="preload" href="{r}assets/fontes/newsreader-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="{r}assets/fontes/instrument-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{r}css/kc.css?v={VER_CSS}">
{extra}<script>/* movimento ligado por padrão; ?movimento=0 desliga. Se o kc.js não carregar, tudo fica visível. */
(function(){{var d=document.documentElement;if(!/[?&]movimento=0/.test(location.search))d.classList.add("movimento");addEventListener("load",function(){{if(!window.__kcOk)d.classList.remove("movimento")}})}})()</script>
</head>
<body>
'''

def topo(L, r, pagina):
    # pagina: "home" | "blog"
    base = "" if pagina == "home" else (L["casa"] or "../")
    if pagina == "home": troca_pt, troca_en = ("" if L["lang"] != "en" else "../"), ("en/" if L["lang"] != "en" else "")
    else: troca_pt, troca_en = "../", "../en/"
    pt_atual = ' aria-current="true"' if L["lang"] != "en" else ""; en_atual = ' aria-current="true"' if L["lang"] == "en" else ""
    pt_href = "#inicio" if (pagina == "home" and L["lang"] != "en") else troca_pt
    en_href = "#inicio" if L["lang"] == "en" else troca_en
    cont = "#conteudos" if pagina == "home" else "./"
    sub = "".join(f'<li><a href="{base}#{s}">{t}</a></li>' for s, t in zip(SECOES, L["sub"]))
    sub_m = "".join(f'<a class="sub" href="{base}#{s}">{t}</a>' for s, t in zip(SECOES, L["sub"]))
    solido = " topo--solido" if pagina != "home" else ""
    return f'''<a class="pular" href="#conteudo">{L["pular"]}</a>
<header class="topo{solido}">
  <div class="topo-barra">
    <a class="marca" href="{base}#inicio" aria-label="KC Consultoria em Gestão"><img src="{r}assets/marca/kc-consultoria-negativo-360.webp" srcset="{r}assets/marca/kc-consultoria-negativo-360.webp 360w, {r}assets/marca/kc-consultoria-negativo-720.webp 720w" sizes="90px" width="360" height="220" alt="KC Consultoria em Gestão"></a>
    <nav class="menu" aria-label="Principal">
      <div class="menu-grupo">
        <button type="button" aria-expanded="false" aria-controls="submenu-sobre">{L["menu_sobre"]}{DESCE}</button>
        <ul class="submenu" id="submenu-sobre"><li><a href="{base}#sobre">{L["menu_sobre"]}</a></li>{sub}</ul>
      </div>
      {fora(KCEA, L["menu_assessoria"], L=L)}
      {fora(VIAFOTO, L["menu_trein"], L=L)}
      <a href="{cont}">{L["menu_cont"]}</a>
    </nav>
    <div class="idioma" role="group" aria-label="{L["idioma_rotulo"]}"><a href="{pt_href}" lang="pt-BR" hreflang="pt-BR"{pt_atual}>PT</a><a href="{en_href}" lang="en" hreflang="en"{en_atual}>EN</a></div>
    <a class="botao botao--claro botao--topo" data-whats="{L["zap_msg"]}" href="{ZAP}">{L["conversa"]}</a>
    <button class="menu-botao" type="button" aria-expanded="false" aria-controls="menu-movel" aria-label="{L["abrir_menu"]}"><span></span><span></span></button>
  </div>
  <nav class="menu-movel" id="menu-movel" aria-label="Menu" hidden>
    <a href="{base}#sobre">{L["menu_sobre"]}</a>{sub_m}
    {fora(KCEA, L["menu_assessoria"], L=L)}
    {fora(VIAFOTO, L["menu_trein"], L=L)}
    <a href="{cont}">{L["menu_cont"]}</a>
    <a class="botao botao--claro" data-whats="{L["zap_msg"]}" href="{ZAP}">{L["conversa"]}</a>
  </nav>
</header>
'''

def rodape(L, r, pagina):
    base = "" if pagina == "home" else (L["casa"] or "../")
    serv = "".join(f'<li>{fora(u, t, L=L) if ext else f"<a href={chr(34)}{base}{u}{chr(34)}>{t}</a>"}</li>' for t, u, ext in L["serv"])
    sobre = f'<li><a href="{base}#sobre">{L["menu_sobre"]}</a></li>' + "".join(f'<li><a href="{base}#{s}">{t}</a></li>' for s, t in zip(SECOES, L["sub"])) + f'<li><a href="{base}#conteudos">{L["menu_cont"]}</a></li>'
    cont = (f'<li><a href="mailto:{EMAIL}">{EMAIL}</a></li><li><a href="{ZAP}">{L["telefone"]}: +55 (11) 91520-8337</a></li>'
            f'<li>{fora(LINKEDIN, "LinkedIn", L=L)}</li><li>{fora(INSTA, "Instagram", L=L)}</li><li>{fora(FACE, "Facebook", L=L)}</li>')
    return f'''<footer class="rodape">
  <div class="miolo">
    <div class="rodape-topo">
      <a class="rodape-marca" href="{base}#inicio" aria-label="KC Consultoria em Gestão"><img src="{r}assets/marca/kc-consultoria-positivo-360.webp" srcset="{r}assets/marca/kc-consultoria-positivo-360.webp 360w, {r}assets/marca/kc-consultoria-positivo-720.webp 720w" sizes="150px" width="360" height="220" alt="KC Consultoria em Gestão" loading="lazy"></a>
      <p class="rodape-frase">{L["rod_frase"]}</p>
      <a class="botao" data-whats="{L["zap_msg"]}" href="{ZAP}">{L["conversa"]}{SETA}</a>
    </div>
    <div class="rodape-colunas">
      <nav aria-label="{L["rod_serv"]}"><h2>{L["rod_serv"]}</h2><ul>{serv}</ul></nav>
      <nav aria-label="{L["rod_sobre"]}"><h2>{L["rod_sobre"]}</h2><ul>{sobre}</ul></nav>
      <nav aria-label="{L["rod_cont"]}"><h2>{L["rod_cont"]}</h2><ul>{cont}</ul></nav>
    </div>
    <div class="rodape-base"><p style="margin:0">{L["direitos"]}</p><div class="rodape-links"><a class="rodape-portal" href="/portal/"><svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>{L["portal_txt"]}</a><a href="#inicio">{L["topo_txt"]} ↑</a></div></div>
  </div>
</footer>
<a class="zap" data-whats="{L["zap_msg"]}" href="{ZAP}" aria-label="{L["zap_rotulo"]}" target="_blank" rel="noopener">{ZAP_SVG}</a>
<script src="{r}js/kc.js?v={VER_JS}" defer></script>
</body>
</html>
'''

# ——— blog ———
MESES_PT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
MESES_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
def data_pt(d): return f"{d.day} {MESES_PT[d.month - 1]} {d.year}"
def data_en(d): return f"{MESES_EN[d.month - 1]} {d.day}, {d.year}"
def capa(url, w, h): return url.split("?")[0] + f"?w={w}&h={h}&fit=fill&fm=jpg&q=78"

posts, ORIGEM = contentful.artigos(lambda slug: slug)
for p in posts:
    p["pub"] = datetime.date.fromisoformat(p["pub"])
    if ORIGEM == "reserva":
        p["corpo"] = re.sub(r"<img ", '<img loading="lazy" ', p["corpo"])

_cartoes = []
def cartao(p, r, L, href):
    _cartoes.append(1)
    d = data_pt(p["pub"]) if L["lang"] != "en" else data_en(p["pub"])
    return (f'<li class="revelar" style="--d:{(len(_cartoes) - 1) % 3 * 2}"><a class="artigo" href="{href}"><div class="artigo-capa"><img src="{capa(p["img"], 800, 420)}" width="800" height="420" alt="" loading="lazy"></div>'
            f'<div class="artigo-texto"><time datetime="{p["pub"].isoformat()}">{d}</time><h3>{html.escape(p["titulo"])}</h3><p>{html.escape(p["desc"])}</p>'
            f'<span class="ler-artigo">{L["ler_artigo"]}{SETA}</span></div></a></li>')

# ——— página inicial ———
def inicial(k):
    L = T[k]; r = L["casa"]
    alt = '<link rel="alternate" hreflang="pt-BR" href="{0}">\n<link rel="alternate" hreflang="en" href="{1}">\n'.format(SITE, SITE + "en/")
    org = {"@context": "https://schema.org", "@type": "ProfessionalService", "name": "KC Consultoria em Gestão", "url": "https://www.consultoriakc.com/",
           "email": EMAIL, "telephone": "+55 11 91520-8337", "sameAs": [LINKEDIN, INSTA, FACE], "areaServed": ["BR", "US", "GB", "FR", "CH"]}
    alt += f'<script type="application/ld+json">{json.dumps(org, ensure_ascii=False)}</script>\n'
    s = [cabeca(L, r, L["titulo"], L["desc"], alt, url=SITE + ("en/" if k == "en" else "")), topo(L, r, "home"), '<main id="conteudo">\n']
    # carrossel
    s.append(f'<section class="abertura" id="abertura" aria-roledescription="carousel" aria-label="{L["abas_rotulo"]}">\n')
    for i, sl in enumerate(L["slides"]):
        if sl["id"] == "inicio":
            midia = (f'<video autoplay muted playsinline preload="auto" poster="{r}assets/img/abertura-capa-v10.jpg" aria-hidden="true">'
                     f'<source src="{r}assets/video/abertura-reuniao.mp4" type="video/mp4"></video>')
        else:
            arq, pos = SLIDE_IMG[sl["id"]]
            midia = f'<img src="{r}assets/img/{arq}" width="1536" height="1024" alt="" style="object-position:{pos}"{" loading=" + chr(34) + "lazy" + chr(34) if i > 1 else ""}>'
        tag = "h1" if i == 0 else "h2"
        if sl["id"] == "treinamentos":
            cta = f'<a class="botao botao--claro anima" style="--d:3" href="{VIAFOTO}" target="_blank" rel="noopener">{sl["cta"]}{SETA}<span class="so-leitor">{L["fora"]}</span></a>'
        elif "cta" in sl:
            cta = f'<a class="botao botao--claro anima" style="--d:3" data-whats="{sl["msg"]}" href="{ZAP}">{sl["cta"]}{SETA}</a>'
        else:
            cta = f'<a class="botao botao--claro anima" style="--d:3" data-whats="{L["zap_msg"]}" href="{ZAP}">{L["conversa"]}{SETA}</a>'
        parceria = ""
        if sl["id"] == "treinamentos":
            parceria = (f'<div class="parceria anima" style="--d:4"><small>{L["parceria"]}</small><div class="parceria-logos">'
                        f'<img src="{r}assets/parceiros/viafoto-branco.webp" width="480" height="110" alt="Instituto ViaFoto">'
                        f'<img class="moveon" src="{r}assets/parceiros/moveon-branco.webp" width="480" height="151" alt="MoveOn"></div></div>')
        ativo = " ativo" if i == 0 else ""
        s.append(f'''  <div class="slide{ativo}" id="{sl["id"]}" role="tabpanel" aria-roledescription="slide" aria-label="{i + 1} / {len(L["slides"])}: {sl["aba"]}" aria-labelledby="aba-{i}">
    <div class="slide-midia">{midia}</div><div class="slide-sombra" aria-hidden="true"></div>
    <div class="slide-texto"><div class="miolo">
      <p class="slide-selo anima" style="--d:0">{sl["selo"]}</p>
      <{tag} class="anima" style="--d:1">{sl["h"]}</{tag}>
      <p class="slide-sub anima" style="--d:2">{sl["sub"]}</p>
      {cta}
    </div></div>
    {parceria}
  </div>
''')
    abas = "".join(f'<li><button class="aba" type="button" role="tab" id="aba-{i}" aria-controls="{sl["id"]}" aria-selected="{"true" if i == 0 else "false"}"><i></i>{sl["aba"]}<span class="so-leitor"> ({i + 1}/{len(L["slides"])})</span></button></li>' for i, sl in enumerate(L["slides"]))
    s.append(f'''  <div class="abas"><div class="miolo"><ol role="tablist" aria-label="{L["abas_rotulo"]}">{abas}</ol>
    <div class="abas-setas"><button class="anterior" type="button" aria-label="{L["anterior"]}">{ESQ}</button><button class="proximo" type="button" aria-label="{L["proximo"]}">{SETA}</button></div></div></div>
</section>
''')
    # sobre nós: abertura em uma coluna + três frentes que trocam com a rolagem (fixas no computador, empilhadas no celular)
    passos = ""; paineis = ""
    for i, c in enumerate(L["cap"]):
        ps = "".join(f"<p>{p}</p>" for p in c["p"])
        ev = f'<div class="evolucao">{"".join(f"<p>{p}</p>" for p in c["ev"])}</div>' if "ev" in c else ""
        elo = f'<a class="elo" href="{c["elo"][1]}" target="_blank" rel="noopener">{c["elo"][0]}{SETA}<span class="so-leitor">{L["fora"]}</span></a>' if "elo" in c else ""
        passos += (f'<button class="frente-passo" type="button" aria-controls="fp-{i}"{" aria-current=" + chr(34) + "step" + chr(34) if i == 0 else ""}>'
                   f'<i class="trilha" aria-hidden="true"><i></i></i><span class="num">{i + 1:02d}</span><span class="nome"><small>{c["q"]}</small><b>{c["h"]}</b></span></button>')
        paineis += (f'<article class="frente-painel revelar{" ativo" if i == 0 else ""}" id="fp-{i}">'
                    f'<figure class="frente-foto"><img src="{r}assets/img/{SOBRE_IMG[c["img"]]}" width="1400" height="933" alt="" loading="lazy"></figure>'
                    f'<div class="frente-janela"><div class="frente-texto"><span class="quando">{i + 1:02d} · {c["q"]}</span><h3>{c["h"]}</h3>{ps}{ev}{elo}</div></div></article>')
    s.append(f'''<section class="bloco bloco--branco sobre" id="sobre" aria-labelledby="t-sobre">
  <div class="miolo">
    <div class="sobre-abre revelar"><p class="rotulo">{L["sobre_rot"]}</p><h2 class="titulo" id="t-sobre">{L["sobre_h"]}</h2><p class="lead">{L["sobre_lead"]}</p></div>
  </div>
  <div class="frentes" data-frentes>
    <div class="frentes-palco"><div class="miolo">
      <div class="frentes-topo revelar"><p class="cresceu">{L["cresceu"]}</p>
        <nav class="frentes-passos" aria-label="{L["frentes_rotulo"]}">{passos}</nav></div>
      <div class="frentes-paineis">{paineis}</div>
    </div></div>
  </div>
</section>
''')
    # atuação e países
    pinos = "".join(f'<span class="pino pino--{lado}" style="--x:{PINOS[cod][0]}%;--y:{PINOS[cod][1]}%;--atraso:{i * .45:.2f}s"><i></i><span>{nome}</span></span>' for i, (cod, nome, lado) in enumerate(L["paises"]))
    paises = "".join(f"<li>{nome}</li>" for _, nome, _ in L["paises"])
    bx, by = PINOS["brasil"][0] * 10, PINOS["brasil"][1] * 6.71
    arcos = ""
    for k, (cod, f) in enumerate([("eua", -.26), ("inglaterra", .2), ("franca", .29), ("suica", .38)]):
        x, y = PINOS[cod][0] * 10, PINOS[cod][1] * 6.71
        dx, dy = x - bx, y - by
        cx, cy = (bx + x) / 2 + dy * f, (by + y) / 2 - dx * f
        d = f"M{bx:.1f} {by:.1f}Q{cx:.1f} {cy:.1f} {x:.1f} {y:.1f}"
        arcos += f'<path class="arco" d="{d}" pathLength="1" style="--k:{k}"/><path class="cometa" d="{d}" pathLength="1" style="--k:{k}"/>'
    arcos = f'<svg class="mapa-arcos" viewBox="0 0 1000 671" aria-hidden="true">{arcos}</svg>'
    s.append(f'''<section class="bloco bloco--azul atuacao" id="atuacao" aria-labelledby="t-atuacao">
  <div class="miolo atuacao-grade">
    <div class="revelar"><p class="rotulo">{L["at_rot"]}</p><h2 class="titulo" id="t-atuacao">{L["at_h"]}</h2>{"".join(f"<p>{p}</p>" for p in L["at_p"])}
      <p class="setores"><b>{L["setores_t"]}</b>{L["setores"]} <a class="setores-seu" data-whats="{L["setores_msg"]}" href="{ZAP}" target="_blank" rel="noopener">{L["setores_seu"]}</a></p></div>
    <figure class="mapa revelar" style="--d:2;margin:0"><div class="mapa-tela"><img src="{r}assets/img/mapa-pontos.svg" width="1000" height="671" alt="{L["mapa_alt"]}">{arcos}{pinos}</div><ul class="paises" aria-hidden="true">{paises}</ul></figure>
  </div>
</section>
''')
    # clientes: todos aparecem de uma vez numa grade (sem faixa andando)
    logos = "".join(f'<li class="revelar" style="--d:{i % 6}"><img{" class=" + chr(34) + c[2] + chr(34) if c[2] else ""} src="{r}assets/clientes/{c[0]}.png" alt="{c[1]}" loading="lazy"></li>' for i, c in enumerate(CLIENTES))
    logos += f'<li class="logo-cta revelar" style="--d:5"><a data-whats="{L["zap_msg"]}" href="{ZAP}"><span class="cta-ico">{ZAP_SVG}</span><span class="cta-t">{L["cli_cta_t"]}</span><span class="cta-b">{L["conversa"]}{SETA}</span></a></li>'
    s.append(f'''<section class="bloco bloco--branco" id="clientes" aria-labelledby="t-clientes">
  <div class="miolo">
    <div class="cabeca revelar"><div><p class="rotulo">{L["cli_rot"]}</p><h2 class="titulo" id="t-clientes">{L["cli_h"]}</h2></div><p class="lead">{L["cli_lead"]}</p></div>
    <ul class="logos-grade" aria-label="{L["cli_rotulo"]}">{logos}</ul>
  </div>
</section>
''')
    # depoimentos
    deps = "".join(f'''<li class="depo"><figure style="margin:0;display:contents"><blockquote><p>{t}</p></blockquote><button class="ler" type="button" data-mais="{L["ler_mais"]}" data-menos="{L["ler_menos"]}" aria-expanded="false" hidden>{L["ler_mais"]}</button>
      <figcaption><img src="{r}assets/pessoas/{foto}.webp" width="96" height="96" alt="" loading="lazy"><div><b>{nome}</b><span>{cargo}</span></div></figcaption></figure></li>''' for foto, nome, cargo, t in L["deps"])
    s.append(f'''<section class="bloco bloco--cinza depoimentos" id="depoimentos" aria-labelledby="t-depo">
  <div class="miolo">
    <div class="cabeca revelar"><div><p class="rotulo">{L["dep_rot"]}</p><h2 class="titulo" id="t-depo">{L["dep_h"]}</h2></div><p class="lead">{L["dep_lead"]}</p></div>
  </div>
  <div class="depo-esteira revelar"><ul class="depo-faixa" tabindex="0" aria-label="{L["dep_rot"]}">{deps}</ul></div>
  <div class="miolo depo-controles"><button type="button" class="depo-seta" data-dir="-1" aria-label="{L["dep_ant"]}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button type="button" class="depo-seta" data-dir="1" aria-label="{L["dep_prox"]}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
</section>
''')
    # quem conduz
    socios = "".join(f'<article class="socio revelar" style="--d:{i * 2}"><figure class="socio-foto"><img src="{r}assets/pessoas/{foto}.webp" width="360" height="450" alt="{nome}" loading="lazy"></figure><div class="socio-texto"><p class="cargo">{cargo}</p><h3>{nome}</h3><p>{bio}</p></div></article>' for i, (foto, nome, cargo, bio) in enumerate(L["socios"]))
    s.append(f'''<section class="bloco bloco--branco" id="quem-conduz" aria-labelledby="t-qc">
  <div class="miolo">
    <div class="cabeca revelar"><div><p class="rotulo">{L["qc_rot"]}</p><h2 class="titulo" id="t-qc">{L["qc_h"]}</h2></div><p class="lead">{L["qc_lead"]}</p></div>
    <div class="socios">{socios}</div>
  </div>
</section>
''')
    # conteúdos
    cards = "".join(cartao(p, r, L, f'{L["blog_url"]}{p["slug"]}') for p in posts[:3])
    s.append(f'''<section class="bloco bloco--azul" id="conteudos" aria-labelledby="t-cont">
  <div class="miolo">
    <div class="cabeca revelar"><div><p class="rotulo">{L["ct_rot"]}</p><h2 class="titulo" id="t-cont">{L["ct_h"]}</h2></div><p class="lead">{L["ct_lead"]}</p></div>
    <ul class="artigos">{cards}</ul>
    <div class="conteudos-pe"><a class="botao botao--linha-clara" href="{L["blog_url"]}">{L["todos"]}{SETA}</a></div>
  </div>
</section>
</main>
''')
    s.append(rodape(L, r, "home"))
    return "".join(s)

(OUT / "index.html").write_text(inicial("pt"), encoding="utf-8")
(OUT / "en").mkdir(exist_ok=True); (OUT / "en/index.html").write_text(inicial("en"), encoding="utf-8")

# ——— blog: lista e artigos (só em português, como no Contentful) ———
L = dict(T["pt"]); L["casa"] = "../"; r = "../"
(OUT / "blog").mkdir(exist_ok=True)
lista = "".join(cartao(p, r, L, p["slug"]) for p in posts)
(OUT / "blog/index.html").write_text(cabeca(L, r, "Conteúdos | KC Consultoria em Gestão", "Fique por dentro das novidades e tendências em gestão empresarial.", url=SITE + "blog/") + topo(L, r, "blog") + f'''<main id="conteudo">
<section class="pagina-topo"><div class="miolo"><p class="trilha"><a href="../">Início</a> / Conteúdos</p><h1 class="titulo">Conteúdos</h1>
<p class="lead">Fique por dentro das novidades e tendências em gestão empresarial: planejamento estratégico, processos, projetos e liderança.</p></div></section>
<section class="bloco bloco--branco"><div class="miolo"><ul class="artigos">{lista}</ul></div></section>
</main>
''' + rodape(L, r, "blog"), encoding="utf-8")

for i, p in enumerate(posts):
    rel = [q for q in posts if q is not p][:3]
    ld = {"@context": "https://schema.org", "@type": "BlogPosting", "headline": p["titulo"], "description": p["desc"], "image": capa(p["img"], 1200, 630) if p["img"] else OG_IMG,
          "datePublished": p["pub"].isoformat(), "author": {"@type": "Person", "name": p["autor"]},
          "publisher": {"@type": "Organization", "name": "KC Consultoria em Gestão"}, "mainEntityOfPage": f"https://www.consultoriakc.com/blog/{p['slug']}", "dateModified": p["atualizado"]}
    extra = f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>\n'
    corpo = f'''<main id="conteudo">
<section class="pagina-topo"><div class="post-miolo"><p class="trilha"><a href="../">Início</a> / <a href="./">Conteúdos</a></p>
<h1 class="titulo">{html.escape(p["titulo"])}</h1><p class="lead">{html.escape(p["desc"])}</p>
<p class="post-meta"><span>{p["autor"]}</span><time datetime="{p["pub"].isoformat()}">{data_pt(p["pub"])}</time></p></div></section>
<article class="post bloco--branco">
{f'<div class="post-capa"><img src="{capa(p["img"], 1600, 840)}" width="1600" height="840" alt=""></div>' if p["img"] else ""}
<div class="post-miolo corpo">{p["corpo"]}
<div class="post-cta"><p>Quer aplicar isso na sua empresa?</p><a class="botao" data-whats="Olá! Li o artigo &quot;{html.escape(p["titulo"])}&quot; no site e quero conversar com a KC." href="{ZAP}">Inicie uma conversa{SETA}</a></div>
</div>
</article>
<section class="bloco bloco--cinza"><div class="miolo"><div class="cabeca"><div><p class="rotulo">Conteúdos</p><h2 class="titulo">Continue lendo</h2></div></div>
<ul class="artigos">{"".join(cartao(q, r, L, q["slug"]) for q in rel)}</ul></div></section>
</main>
'''
    (OUT / f"blog/{p['slug']}.html").write_text(cabeca(L, r, html.escape(p.get("seo_titulo") or (p["titulo"] + " | KC Consultoria em Gestão")), html.escape(p["desc"]), extra, url=SITE + "blog/" + p["slug"], img=capa(p["img"], 1200, 630) if p["img"] else None) + topo(L, r, "blog") + corpo + rodape(L, r, "blog"), encoding="utf-8")

# 404 do GitHub Pages
BASE = os.environ.get("PAGES_BASE", "").rstrip("/") + "/"
L = dict(T["pt"]); L["casa"] = BASE; r = BASE
(OUT / "404.html").write_text(cabeca(L, r, "Página não encontrada | KC Consultoria em Gestão", "Página não encontrada.") + topo(L, r, "blog").replace('href="./"', f'href="{r}blog/"').replace('href="../en/"', f'href="{r}en/"').replace('href="../"', f'href="{r}"') + f'''<main id="conteudo"><section class="pagina-topo"><div class="miolo"><h1 class="titulo">Página não encontrada</h1>
<p class="lead">O endereço pode ter mudado. Volte ao início ou veja os conteúdos.</p><p style="margin-top:28px;display:flex;gap:12px;flex-wrap:wrap"><a class="botao botao--claro" href="{r}">Ir para o início</a><a class="botao botao--linha-clara" href="{r}blog/">Ver os conteúdos</a></p></div></section></main>
''' + rodape(L, r, "blog"), encoding="utf-8")
hoje = datetime.date.today().isoformat()
urls = [(SITE, hoje, "1.0"), (SITE + "en/", hoje, "0.8"), (SITE + "blog/", posts[0]["pub"].isoformat(), "0.8")]
urls += [(SITE + "blog/" + p["slug"], p["atualizado"], "0.7") for p in posts]
(OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + "".join(f"  <url><loc>{u}</loc><lastmod>{d}</lastmod><priority>{pr}</priority></url>\n" for u, d, pr in urls) + "</urlset>\n", encoding="utf-8")
(OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nDisallow: /portal/\nDisallow: /portal-novo/\n\nSitemap: {SITE}sitemap.xml\n", encoding="utf-8")
print(f"ok: {len(posts)} artigos ({ORIGEM}); mais recente: {posts[0]['slug']} {posts[0]['pub']}")
