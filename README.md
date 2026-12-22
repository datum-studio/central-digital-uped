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

> A leitura de `cardapio`, `destaque`, `comunicados`, `aniversariantes`, `pops`,
> `documentos`, `educacao`, `alertas` e `indicadores` é
> pública de propósito — a Home não exige login, só as telas de edição exigem.
> Se você editar as regras direto no Console (em vez de colar este arquivo),
> confira se ficou `allow read: if true;` nessas coleções — do
> contrário a Home trava em "Carregando…" pra sempre.

## 3. Criar os primeiros usuários

Nesta Fase 1 não existe autocadastro (por segurança). Para cada funcionário que
vai editar conteúdo:

1. **Authentication → Users → Add user** — crie o e-mail e uma senha provisória
2. Copie o **UID** gerado
3. **Firestore Database → Iniciar coleção** → nome `usuarios`
4. Crie um documento com **ID = o UID copiado**, com os campos:
   - `nome` (string) — ex.: "Maria Nutricionista"
   - `papel` (string) — um de: `admin`, `nutricao`, `educacao_permanente`, `direcao`, `rh`, `qualidade`

Repita para cada pessoa que vai alimentar conteúdo. A Direção pode ter papel `admin`
para editar tudo.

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
usuarios/{uid}          → { nome, papel }
cardapio/atual           → { dias: { segunda: {almoco:[...], sobremesa}, ... }, semanaInicio, atualizadoPor }
destaque/{id}            → { titulo, arquivoUrl, atualizadoEm, atualizadoPor }
aniversariantes/{id}     → { nome, dia, mes, atualizadoPor }   (editável pelo RH/admin; só dia e mês, sem ano)
comunicados/{id}         → { titulo, corpo, data, ativo, atualizadoPor }   (já editável pelo painel: Direção)
pops/{id}                → { titulo, categoria, versao, descricao, arquivoUrl, ativo, atualizadoEm, atualizadoPor }   (editável pelo NEP/admin; página pública pops.html)
educacao/{id}            → { tipo (treinamento|material|certificado|link), titulo, data (AAAA-MM-DD), horario, local, publico, responsavel, descricao, arquivoUrl, ativo, atualizadoEm, atualizadoPor }   (editável pelo NEP/admin; página pública educacao.html)
alertas/{id}             → { titulo, corpo, nivel (informativo|atencao|urgente), ativo, atualizadoEm, atualizadoPor }   (Qualidade/admin; aparece em qualidade.html)
indicadores/{id}         → { nome, mes (AAAA-MM), valor, meta, unidade, sentido (maior|menor), observacao, ativo, atualizadoEm, atualizadoPor }   (Qualidade/admin; um lançamento por indicador/mês)
notificacoes/{id}        → { tipo, dataEvento, setor, descricao, dano, contato, status (nova|analise|concluida), criadoEm }   (qualquer pessoa CRIA sem login; só Qualidade/Direção/admin leem, alteram e excluem)
cursos/{id}              → { titulo, descricao, dataInicio, dataFim, cargaHoraria, horario, local, instrutor, vagas, inscricoesAbertas, checkinAberto, assinaturaImg (PNG em base64), assinaturaNome, assinaturaCargo, textoCertificado, ativo, atualizadoEm, atualizadoPor }   (só admin escreve; leitura pública)
inscricoes/{cursoId}_{cpfHash} → { cursoId, nome, cpfHash, email, telefone, setor, cargo, criadoEm, presente }   (criação pública enquanto as inscrições estiverem abertas; leitura só do admin)
checkins/{cursoId}_{cpfHash}   → { cursoId, nome, cpfHash, em }   (criação pública enquanto o check-in estiver aberto; leitura só do admin)
certificados/{cpfHash}   → { nome, itens: [ { codigo, cursoId, cursoTitulo, cargaHoraria, data } ] }   (get público pelo id; a coleção não pode ser listada)
validacoes/{codigo}      → { nome, cursoId, cursoTitulo, cargaHoraria, dataConclusao, emitidoEm }   (get público, para validar o código impresso)
documentos/{id}          → { titulo, categoria, referencia, descricao, arquivoUrl, ativo, atualizadoEm, atualizadoPor }   (editável pela Direção/admin; página pública documentos.html)
```

`aniversariantes` e `comunicados` já são editáveis pelo painel (`admin.html`).

## Próximos passos (Fase 2)

- Seções de POPs, Documentos Institucionais, Educação Permanente, Qualidade,
  Indicadores, Banco de Ideias e Contatos
- Painel administrativo unificado (hoje o `admin.html` já segue esse padrão,
  só falta crescer com as novas seções)

## Notificação de evento adverso

A coleção `notificacoes` é a única em que qualquer pessoa pode **criar** um
documento sem estar logada — é o que permite a notificação anônima pela página
`qualidade.html`. As regras não deixam ninguém **ler**, alterar ou apagar sem o
papel `qualidade`, `direcao` ou `admin`, e limitam o tamanho e os campos do que
entra. O formulário tem ainda um campo-armadilha invisível contra robôs.

Se algum dia o portal passar a receber envios automatizados indevidos, as saídas
são: exigir login para notificar, trocar o formulário por um Google Forms, ou
colocar o App Check do Firebase na frente da coleção.

## Cursos e certificados

Fluxo: o admin cadastra o curso no painel e sobe a imagem da assinatura; divulga o
link `curso.html?id=...`; a pessoa se inscreve; no dia, o admin marca "Check-in
liberado" e a pessoa confirma presença pela mesma página (ou o admin marca a
presença na lista); por fim o admin clica em emitir e cada pessoa baixa o
certificado em `certificados.html`, informando o CPF.

**O CPF não é gravado.** O navegador transforma o CPF num código de 32 caracteres
(`cpfHash`, em `js/cert.js`) e é esse código que vai para o banco. Por isso:

- o documento do certificado só é encontrado por quem sabe o CPF, já que o id vem dele;
- as regras proíbem listar as coleções `certificados` e `validacoes`, então ninguém
  consegue varrer os nomes;
- `inscricoes` e `checkins` só podem ser lidos por quem tem papel `admin`.

A assinatura é guardada como PNG em base64 dentro do documento do curso, porque o
Firebase Storage exigiria o plano Blaze. O navegador reduz a imagem antes de salvar;
o limite do Firestore é 1 MB por documento.

O campo de vagas é informativo: como a lista de inscritos é privada, a página de
inscrição não tem como contar quantas vagas restam e não bloqueia sozinha.

O certificado usa a **mesma arte aprovada** nas capacitações de Punção Intraóssea e
Doenças Infecciosas e Febris. A arte virou um fundo genérico (`js/cert-arte.js`):
o texto do curso foi removido da imagem e agora é desenhado por cima, então a mesma
arte serve a qualquer curso. As fontes Baloo 2 e Nunito vão embutidas em
`js/cert-fontes.js`, como no projeto original, para o PDF não depender de fonte
instalada no computador de quem baixa.

`certificado.html` gera o PDF em A4 paisagem com jsPDF, mostra a prévia na tela e
oferece o download. O QR Code aponta para `certificados.html?v=CODIGO`, que abre a
tela de validação já preenchida. Bibliotecas usadas, as mesmas do projeto antigo:
jsPDF 2.5.2 e qrcode-generator 1.4.4, ambas por CDN.

Cada curso tem duas assinaturas: a 1 (facilitador) e a 2 (direção, opcional). Com
uma só, ela sai centralizada. Cada assinatura tem imagem, nome, cargo e registro.

O texto do corpo pode ser trocado por curso no campo "Texto do certificado", com
`{curso}`, `{carga}`, `{data}` e `{facilitador}`, e negrito escrito como `**assim**`.

## Aviso automático no UPED News

Todo curso cadastrado gera um aviso no UPED News da Home, com data, local, carga
horária e link de inscrição. Se um aviso ficar obsoleto, oculte ou exclua pela área
UPED News (Comunicados) do painel — apagar o curso não apaga o aviso.

## E-mail de confirmação (Apps Script)

A Central é um site estático: não tem servidor e, sozinha, não envia e-mail. O envio
é feito por um app da web do Apps Script, na conta Google da Datum Studio, igual ao
sistema das capacitações. São duas mensagens: confirmação de inscrição e aviso de
certificado disponível.

Para ligar:

1. Em https://script.google.com, crie um projeto novo e cole o conteúdo de
   `apps-script/Code.gs`.
2. Troque a linha `var CHAVE = 'troque-esta-chave';` por uma frase sua.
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

## Página do curso vista pelo admin

Quem está logado com papel `admin` vê, em `curso.html`, o controle do curso no lugar
do formulário de inscrição: abrir e fechar inscrições, liberar e fechar o check-in e
atalho para os inscritos. Para conferir como a equipe vê a página, abra o link numa
janela anônima. Esses mesmos botões também estão na lista de cursos do painel.

## Faixa de sessão nas páginas públicas

Todas as páginas mostram, no topo, quem está logado e o papel. Quem tem permissão
na área daquela página ganha também o atalho que abre a parte certa do painel —
`js/sessao.js` monta isso e `admin.html?area=educacao` abre a área direto. Quem não
está logado vê apenas o link Entrar.
