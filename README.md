# Central Digital UPED — Fase 1

Portal institucional colaborativo da UPED. Fase 1: estrutura principal, login por
setor, cardápio da semana (Nutrição) e documento em destaque (Direção/NEP) já
editáveis de verdade.

## 1. Criar o projeto Firebase

1. Acesse https://console.firebase.google.com e crie um projeto novo (ex.: `central-digital-uped`)
2. Em **Authentication → Sign-in method**, ative **E-mail/senha**
3. Em **Firestore Database**, clique em **Criar banco de dados** → modo **produção**
4. Em **Configurações do projeto → Geral → Seus apps**, clique no ícone `</>` (Web),
   registre o app e copie o objeto `firebaseConfig`
5. Cole esse objeto em `js/firebase-config.js`, substituindo os `"COLE_AQUI"`

## 2. Publicar as regras de segurança

No Console do Firebase, vá em **Firestore Database → Regras** e cole o conteúdo
de `firestore.rules` deste projeto. Clique em **Publicar**.

> O portal é só da equipe: a leitura exige cadastro ativo (`membro()`, nas regras).
> Sem login só abrem um curso pelo link, a inscrição, o check-in (quando ligado) e os certificados.
> Cole sempre o arquivo inteiro, em vez de editar as regras direto no Console.

### Código da equipe

Em **Acessos**, o administrador cria o código e usa "Copiar convite". Cada pessoa entra em
"Primeiro acesso" (`login.html`), põe nome, e-mail, senha e o código, e passa a ler o portal. Quem
edita continua sendo só quem o administrador marcar. O código fica em `config/acesso`, que só o
administrador lê; quem confere é a regra do banco. Ao bloquear alguém, troque também o código.
As páginas fechadas têm `js/porteiro.js` no `<head>`; página nova da equipe precisa dessa linha.

## 3. Cadastrar quem acessa o painel

O primeiro administrador é criado à mão: **Authentication → Users → Add user**, copie
o **UID** e crie em `usuarios` um documento com esse ID e os campos `nome`, `email` e
`papel` = `admin`. Daí em diante tudo é feito pelo painel, em **Acessos** (só
administradores veem):

- **Cadastrar pessoa**: nome, e-mail e os módulos que ela pode usar. A conta é criada
  na hora e a pessoa recebe um link para criar a senha. O link vale cerca de 1 hora;
  depois disso ela usa "Primeiro acesso ou esqueci a senha" na tela de login.
- **Editar**: muda o nome, o tipo de acesso e os módulos.
- **Bloquear**: tira o acesso na hora, sem apagar o cadastro.
- **Excluir login**: tira o acesso e some da lista. O cadastro fica guardado, marcado como
  `excluido`, para a mesma pessoa poder ser cadastrada de novo com o mesmo e-mail. Para
  apagar também a conta, use Authentication, no Console do Firebase.
- **Administrador**: usa todos os módulos e também cadastra pessoas. Ninguém consegue
  bloquear nem rebaixar a si mesmo, para o portal não ficar sem administrador.

Os módulos controlam quem **edita** pelo painel. As páginas do portal continuam
abertas para leitura a toda a equipe. Cadastros antigos, feitos só com `papel`, seguem valendo como
antes até alguém editar a pessoa em Acessos.

A lista de módulos fica em `js/auth.js` (`MODULOS`) e cada coleção tem a regra
correspondente em `firestore.rules` (`pode("modulo", [papéis antigos])`). Quem protege
os dados são as regras; a tela só esconde o que a pessoa não usa.

## 4. Rodar localmente

Não precisa de build — é HTML puro. Basta abrir `index.html` num navegador, ou
usar qualquer servidor estático local (ex.: extensão "Live Server" do VS Code).

## 5. Publicar no GitHub Pages

```bash
git init
git add .
git commit -m "Central Digital UPED — Fase 1"
git branch -M main
git remote add origin <URL_DO_SEU_REPOSITORIO>
git push -u origin main
```

No GitHub: **Settings → Pages → Branch: main → pasta / (root)** → salvar. Em
alguns minutos o site fica disponível em `https://<seu-usuario>.github.io/<repo>/`.

## Estrutura de dados usada nesta fase

```
usuarios/{uid}          → { nome, email, papel, modulos: [...], ativo, atualizadoEm, atualizadoPor }   (admin escreve; cada pessoa lê o próprio e cria o próprio com o código da equipe)
config/acesso           → { codigo, aberto, atualizadoEm, atualizadoPor }   (código da equipe; só admin)
cardapio/atual           → { dias: { segunda: {almoco:[...], sobremesa, jantar:[...], sobremesaJantar}, ... }, semanaInicio, atualizadoPor }
destaque/{id}            → { titulo, arquivoUrl, atualizadoEm, atualizadoPor }
aniversariantes/{id}     → { nome, dia, mes, atualizadoPor }   (editável pelo RH/admin; só dia e mês, sem ano)
comunicados/{id}         → { tipo (comunicado|aviso|reuniao|evento|campanha|curso), titulo, dataEvento, dataFim, horaInicio, horaFim, local, quando (texto livre dos antigos), corpo, link, linkTexto, data, ativo, atualizadoPor }   (Direção; com dataEvento entra na agenda, js/agenda.js; página comunica.html e os 3 últimos no UPED News; avisos antigos não têm tipo e guardam HTML no corpo)
pops/{id}                → { titulo, categoria, versao, descricao, arquivoUrl, ativo, atualizadoEm, atualizadoPor }   (editável pelo NEP/admin; página pública pops.html)
educacao/{id}            → { tipo (treinamento|material|certificado|link), titulo, data (AAAA-MM-DD), horario, local, publico, responsavel, descricao, arquivoUrl, ativo, atualizadoEm, atualizadoPor }   (editável pelo NEP/admin; página pública educacao.html)
alertas/{id}             → { titulo, corpo, nivel (informativo|atencao|urgente), ativo, atualizadoEm, atualizadoPor }   (Qualidade/admin; aparece em qualidade.html)
alertas/metas-seguranca  → { ativo: false, metas: [{ texto, visivel }] }   (quadro Metas de segurança do paciente, em qualidade.html; editado no painel, js/metas.js)
indicadores/{id}         → { nome, mes (AAAA-MM), valor, meta, unidade, sentido (maior|menor), observacao, ativo, atualizadoEm, atualizadoPor }   (Qualidade/admin; um lançamento por indicador/mês)
notificacoes/{id}        → { tipo, dataEvento, setor, descricao, dano, contato, status (nova|analise|concluida), criadoEm }   (a equipe CRIA; só Qualidade/Direção/admin leem, alteram e excluem)
cursos/{id}              → { titulo, descricao, dataInicio, dataFim, cargaHoraria, horario, local, instrutor, vagas, inscricoesAbertas, checkinAberto, assinaturaImg (PNG em base64), assinaturaNome, assinaturaCargo, textoCertificado, ativo, atualizadoEm, atualizadoPor }   (escreve quem tem o módulo Cursos; cada curso abre pelo link; a lista é da equipe)
vagas/{cursoId}          → { total }   (inscritos de curso com limite; só o número, aberto pelo id)
vagas_controle/{cursoId} → { total, ultima }   (confere o limite; só o módulo Cursos lê)
inscricoes/{cursoId}_{cpfHash} → { cursoId, nome, cpfHash, email, telefone, setor, cargo, criadoEm, presente, presenteEm, presentePor }   (criação pública enquanto as inscrições estiverem abertas; leitura de quem tem o módulo Cursos)
checkins/{cursoId}_{cpfHash}   → { cursoId, nome, cpfHash, em }   (criação pública enquanto o check-in estiver aberto; leitura de quem tem o módulo Cursos)
certificados/{cpfHash}   → { nome, itens: [ { codigo, cursoId, cursoTitulo, cargaHoraria, data } ] }   (get público pelo id; a coleção não pode ser listada)
validacoes/{codigo}      → { nome, cursoId, cursoTitulo, cargaHoraria, dataConclusao, emitidoEm }   (get público, para validar o código impresso)
boletins/{SE53_2026}     → { semana, destaques, publicado, atualizadoEm, atualizadoPor }   (módulo Boletim/admin; a equipe só lê se publicado; página boletim.html)
contatos/{id}            → { grupo, nome, ramal, telefone, email, observacao, ativo, atualizadoEm, atualizadoPor }   (RH/Direção/admin; página contatos.html)
ideias/{id}              → { titulo, descricao, setor, autor, contato, mostrarNome, status (nova|analise|aprovada|implantada|arquivada), criadoEm, resposta }   (a equipe CRIA; só o módulo Banco de Ideias lê)
ideias_publicas/{id}     → { titulo, descricao, setor, autor, status, resposta, publicadaEm }   (cópia sem o contato; é o que aparece em ideias.html)
documentos/{id}          → { titulo, categoria, referencia, descricao, arquivoUrl, ativo, atualizadoEm, atualizadoPor }   (editável pela Direção/admin; página pública documentos.html)
```

`aniversariantes` e `comunicados` já são editáveis pelo painel (`admin.html`).

## Leitura no site, edição no painel

- As páginas mostram a todos o mesmo conteúdo. Quem pode editar ganha só um botão a mais.
- O painel usa os nomes, a ordem e as cores dos cards da Home (`MENU`, em `admin.html`).
- Toda área abre na lista do que já existe; o formulário só aparece no botão "+ Novo".
- A tela do painel fica no endereço (`admin.html?area=cursos&curso=ID`), então F5 e o
  botão Voltar do navegador funcionam.
- Certificado sai sozinho dos Cursos. O tipo "certificado" de `educacao` só existe para
  arquivos antigos já publicados.
- Curso com certificado emitido não pode ser excluído (o certificado usa a assinatura
  guardada nele): use "Ocultar do site".

## Notificação de evento adverso

Na coleção `notificacoes`, qualquer pessoa da equipe pode **criar** um documento pela
página `qualidade.html`. O login não é gravado, então a notificação pode ser anônima. As regras não deixam ninguém **ler**, alterar ou apagar sem o
módulo Notificações, e limitam o tamanho e os campos do que
entra. O formulário tem ainda um campo-armadilha invisível contra robôs.

Se algum dia o portal passar a receber envios automatizados indevidos, as saídas
são: exigir login para notificar, trocar o formulário por um Google Forms, ou
colocar o App Check do Firebase na frente da coleção.

## Cursos e certificados

Fluxo: o admin cadastra o curso no painel e sobe a imagem da assinatura; divulga o
link `curso.html?id=...`; a pessoa se inscreve; no dia, a equipe marca a
presença na lista do curso, no painel; por fim clica em emitir e cada pessoa baixa
o certificado em `certificados.html`, informando o CPF. O check-in pelo celular do
participante é uma opção, desligada de início (`checkinAberto`). As três etapas
ficam em `js/curso-etapas.js`.

PIO e Febris têm site próprio, mas o certificado abre na Central
(`certificado.html?curso=pio&c=CODIGO`): ver `js/cert-externos.js`.

**O CPF não é gravado.** O navegador transforma o CPF num código de 32 caracteres
(`cpfHash`, em `js/cert.js`) e é esse código que vai para o banco. Por isso:

- o documento do certificado só é encontrado por quem sabe o CPF, já que o id vem dele;
- as regras proíbem listar as coleções `certificados` e `validacoes`, então ninguém
  consegue varrer os nomes;
- `inscricoes` e `checkins` só podem ser lidos por quem tem o módulo Cursos.

A assinatura é guardada como PNG em base64 dentro do documento do curso, porque o
Firebase Storage exigiria o plano Blaze. O navegador reduz a imagem antes de salvar;
o limite do Firestore é 1 MB por documento.

Com limite de vagas, a inscrição pelo link fecha sozinha quando lota. Quem garante é a regra
do banco: cada inscrição grava junto +1 em `vagas/{id}` (`{ total }`, aberto) e em
`vagas_controle/{id}` (`{ total, ultima }`, só o módulo Cursos lê, porque `ultima` leva o
cpfHash). Pelo painel dá para inscrever além do limite. Ao abrir o curso, o painel acerta a
contagem (`acertarVagas`, em `js/curso-etapas.js`). Vagas 0 = sem limite.

O certificado usa a **mesma arte aprovada** nas capacitações de Punção Intraóssea e
Doenças Infecciosas e Febris. A arte virou um fundo genérico (`js/cert-arte.js`):
o texto do curso foi removido da imagem e agora é desenhado por cima, então a mesma
arte serve a qualquer curso. As fontes Baloo 2 e Nunito vão embutidas em
`js/cert-fontes.js`, como no projeto original, para o PDF não depender de fonte
instalada no computador de quem baixa.

`certificado.html` gera o PDF em A4 paisagem com jsPDF, mostra a prévia na tela e
oferece o download. O QR Code aponta para `certificados.html?v=CODIGO`, que abre a
tela de validação já preenchida. No celular a prévia é desenhada como imagem com o
PDF.js 3.11.174 (`js/vendor/pdf.min.js`), porque o navegador não mostra PDF na página. Bibliotecas usadas, as mesmas do projeto antigo:
jsPDF 2.5.2 e qrcode-generator 1.4.4, ambas por CDN.

Cada curso tem duas assinaturas: a 1 (facilitador) e a 2 (direção, opcional). Com
uma só, ela sai centralizada. Cada assinatura tem imagem, nome, cargo e registro.

O texto do corpo pode ser trocado por curso no campo "Texto do certificado", com
`{curso}`, `{carga}`, `{data}` e `{facilitador}`, e negrito escrito como `**assim**`.

## Aviso automático no UPED News

Todo curso cadastrado gera um aviso no UPED News da Home, com data, local, carga
horária e link de inscrição. Se um aviso ficar obsoleto, oculte ou exclua em
Direção Comunica, no painel — apagar o curso não apaga o aviso.

## E-mail de confirmação (Apps Script)

A Central é um site estático: não tem servidor e, sozinha, não envia e-mail. O envio
é feito por um app da web do Apps Script, na conta Google da Datum Studio, igual ao
sistema das capacitações. São duas mensagens: confirmação de inscrição e aviso de
certificado disponível.

Para ligar:

1. Em https://script.google.com, crie um projeto novo e cole o conteúdo de
   `apps-script/Code.gs`.
2. Confira se a linha `var CHAVE` está igual à `EMAIL_CHAVE` de `js/email-config.js`.
3. Implantar → Nova implantação → Tipo: **app da Web** → Executar como: **eu** →
   Quem pode acessar: **qualquer pessoa** → Implantar. Autorize na primeira vez.
4. Copie o endereço gerado (termina em `/exec`).
5. Em `js/email-config.js`, preencha `EMAIL_URL` com esse endereço e `EMAIL_CHAVE`
   com a mesma frase do passo 2. Suba o arquivo.
6. Para testar, abra o endereço no navegador: ele responde com quantas mensagens
   foram enviadas hoje.

Enquanto `EMAIL_URL` estiver em branco, tudo funciona normalmente e nada é enviado.
O e-mail é sempre melhor esforço: se o envio falhar, a inscrição e a emissão do
certificado já foram gravadas e não são afetadas.

Limites e cuidados:

- Conta Google comum envia até 100 destinatários por dia; o script tem uma trava
  própria em 120 mensagens diárias, ajustável em `LIMITE_DIARIO`.
- A chave fica visível no código da página, como qualquer coisa publicada num site
  estático. Ela evita uso casual do endereço, não um abuso determinado. A proteção
  real é o script só montar dois modelos de texto fixo: ninguém consegue usá-lo para
  enviar conteúdo próprio, e os dados recebidos passam por limpeza antes de entrar
  na mensagem.


### Divulgar um curso

`curso.html?id=...` é a página de divulgação: quem chega pelo link vê só o curso (sem o menu do
portal) e se inscreve ali mesmo. No painel, "Divulgar" abre a mensagem pronta para o WhatsApp e uma
imagem com QR code (`js/curso-divulgar.js`, `css/curso.css`). Tudo sai do cadastro do curso; campo em
branco não aparece. A prévia do link no WhatsApp é igual para todos os cursos
(`img/visual/curso-previa.jpg`), porque o WhatsApp não executa o JavaScript da página.

## Inscrever alguém pelo painel

Em Cursos e Certificados, abra "Inscritos" no curso e use "+ Inscrever alguém". Serve
para quem chegou sem se inscrever e funciona mesmo com as inscrições fechadas. Dá para
já marcar a pessoa como presente. Exige a versão do `firestore.rules` em que quem tem o módulo Cursos
pode criar inscrições: publique as regras no Firebase antes de usar.

## Página do curso vista pelo admin

Quem tem o módulo Cursos vê, em `curso.html`, o controle do curso no lugar
do formulário de inscrição: abrir e fechar inscrições, liberar e fechar o check-in e
atalho para os inscritos. Para conferir como a equipe vê a página, abra o link numa
janela anônima. Esses mesmos botões também estão na lista de cursos do painel.

## Faixa de sessão nas páginas públicas

Todas as páginas mostram, no topo, quem está logado e o papel. Quem tem permissão
na área daquela página ganha também o atalho que abre a parte certa do painel —
`js/sessao.js` monta isso e `admin.html?area=educacao` abre a área direto. Quem não
está logado vê apenas o link Entrar.

## Boletim Epidemiológico (`boletim.html`)

Os números entram sozinhos, do Sistema de Plantão (`uped-plantao`) e das planilhas
(`uped-cenario-epi`). Quem tem o módulo Boletim na tela Acessos (a Direção já tem) abre o Boletim no painel
(`boletim.html?editar=1`), escreve os Destaques da Semana e clica em "Publicar no
site". A equipe só vê as semanas publicadas. Só aparecem semanas completas (7 dias,
diurno e noturno). Exige o bloco `boletins` do `firestore.rules` publicado no Firebase.
As imagens ficam em `img/boletim/` e a parte de publicar em `js/boletim-publicacao.js`.

## Aplicativo no celular

- Nome, cor e ícones: `app.webmanifest` e `img/app/`. O convite para instalar e a atualização ao voltar: `js/app.js`.
- **Não criar service worker** (cópia do portal guardada no aparelho): prenderia a equipe em versão antiga e deixaria no celular dados que exigem login. O app sempre abre o que está publicado.
- Página nova da equipe leva no `<head>` as linhas `manifest`, `apple-touch-icon` e `apple-mobile-web-app-title`, e `js/app.js` no fim.
- As páginas abertas (curso e certificados) não oferecem instalar.

## Detalhes do visual

- **Cor principal**: azul `--navy`. Cinzas, linhas e sombras puxam para ele. As cores das áreas (`b-*`, `c-*`) ficam.
- **Botão** numa linha só. Texto longo: encurtar, ou esconder o começo no celular com `so-largo`.
- **Contorno do foco**: usa `--foco`. Bloco colorido novo define a sua; cartão branco dentro dele volta para `--navy`.
- **Tempo**: o que se sobrepõe usa `--entra` e `--sai`. Animar só `transform` e `opacity`.
- **Altura da tela** em `svh` ou `dvh`. **Datas** por extenso com `diaExtenso` (`js/comunicados.js`).
- **Códigos**: classe `codigo` (zero cortado, fonte Inter em `css/codigo.woff2`, licença OFL).
- **Página nova** leva as linhas `og:` no `<head>`. A capa é `img/visual/central-previa.jpg`.

## Segurança

- **Quem protege os dados são as regras** (`firestore.rules`). A `apiKey` do Firebase é pública por natureza.
- **Bibliotecas** ficam em `js/vendor/`, sem depender de outros sites: Firebase 10.13.0, jsPDF 4.2.1,
  Chart.js 4.4.0 e qrcode-generator 1.4.4. Para atualizar, troque o arquivo e o `?v=` nas páginas.
- **Política de conteúdo**: a primeira linha do `<head>` de cada página diz de onde ela pode carregar coisas.
  Serviço ou imagem de outro site só funciona se o endereço entrar ali, em todas as páginas que o usam.
- **Sessão**: termina depois de 2 horas sem uso (`js/auth.js`), a não ser que a pessoa marque "Continuar conectado" ao entrar.
- **Código do certificado** é sorteado. Nunca gerar a partir do CPF: daria para descobrir o CPF pelo código.
- **E-mail**: `apps-script/Code.gs` só aceita link do próprio portal. Mudou o arquivo, cole de novo no Apps
  Script (mantendo a CHAVE em uso) e publique uma nova versão.
