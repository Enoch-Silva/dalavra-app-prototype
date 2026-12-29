# E-mail: SMTP próprio e modelos em português (Fase 3)

O envio de e-mail que o Supabase traz de origem é só para testes: manda poucos e-mails por hora
e só para os endereços da equipa do projeto. Antes de abrir a app a outras pessoas, liga um
SMTP próprio e cola os modelos de `supabase/templates/`.

Não há projeto Supabase criado: estes passos fazem-se no painel quando houver.

## 1. Escolher um serviço de SMTP com plano gratuito

Qualquer um destes serve para o volume do MVP (confirmações de conta e recuperação de
palavra-passe). Os limites mudam: confirma-os no site antes de escolher.

| Serviço | Plano gratuito (indicativo) | Notas |
|---|---|---|
| Brevo | ~300 e-mails/dia | SMTP incluído; pede dados da empresa |
| Resend | ~3.000/mês, ~100/dia | SMTP simples; 1 domínio no plano gratuito |
| Mailjet | ~6.000/mês, ~200/dia | Mostra a marca Mailjet no plano gratuito |
| SMTP2GO | ~1.000/mês | Bom painel de entregas |

Regras do plano (secção «Custos a controlar»): sem serviços pagos novos sem perguntar. Se um
plano gratuito deixar de chegar, falar antes de mudar.

## 2. Preparar o domínio

1. Usa um endereço do domínio da app, por exemplo `nao-responder@dalavra.ao`. Endereços
   `@gmail.com` acabam no spam.
2. No serviço escolhido, adiciona o domínio e copia os registos DNS que ele indicar:
   - **SPF** (TXT): autoriza o serviço a enviar pelo domínio;
   - **DKIM** (TXT ou CNAME): assinatura dos e-mails;
   - **DMARC** (TXT em `_dmarc`): começa com `v=DMARC1; p=none; rua=mailto:<o teu e-mail>` e
     passa a `p=quarantine` quando os relatórios estiverem limpos.
3. Espera que o serviço mostre o domínio como verificado.
4. Cria as credenciais SMTP (utilizador e palavra-passe ou chave de API) e guarda-as num gestor
   de palavras-passe. **Não vão para o repositório nem para `.env.local`**: só ficam no painel do
   Supabase.

## 3. Ligar o SMTP no Supabase

*Authentication → Emails → SMTP Settings* → **Enable custom SMTP**:

| Campo | Valor |
|---|---|
| Sender email | `nao-responder@dalavra.ao` |
| Sender name | `daLavra` |
| Host | o do serviço (ex.: `smtp-relay.brevo.com`, `smtp.resend.com`) |
| Port | `587` (STARTTLS) ou `465` (TLS) |
| Username / Password | as credenciais do passo 2.4 |

Depois, em *Authentication → Rate Limits*, revê o limite de envio de e-mails (o valor por
omissão é baixo; ajusta-o ao limite diário do plano gratuito escolhido) e o intervalo mínimo
entre e-mails para o mesmo utilizador.

## 4. Colar os modelos

*Authentication → Emails → Templates*. Para cada modelo, copia o assunto e o HTML inteiro do
ficheiro (o comentário do topo não aparece no e-mail):

| Modelo no painel | Ficheiro | Assunto |
|---|---|---|
| Confirm signup | `supabase/templates/confirmar-conta.html` | Confirme a sua conta no daLavra |
| Reset password | `supabase/templates/recuperar-palavra-passe.html` | Escolha uma palavra-passe nova |
| Change email address | `supabase/templates/mudar-email.html` | Confirme o seu novo e-mail no daLavra |

Os modelos não usam `{{ .ConfirmationURL }}`. Apontam para a app,
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=…`, e a rota
`src/app/auth/confirm/route.ts` troca o `token_hash` por uma sessão com `verifyOtp` (funciona
mesmo que o link seja aberto noutro browser ou no telemóvel). Para onde vai a seguir:

- confirmar conta: `next={{ .RedirectTo }}`, que é o `emailRedirectTo` da app
  (`…/auth/confirm?next=/cesta`); a rota volta à página onde a pessoa estava;
- recuperar palavra-passe: `/nova-palavra-passe`;
- mudar e-mail: `/perfil`.

Se o link falhar (expirado ou já usado), a rota manda para `/entrar?erro=link`.

Quem usar a CLI localmente pode apontar os mesmos ficheiros no `supabase/config.toml`:

```toml
[auth.email.template.confirmation]
subject = "Confirme a sua conta no daLavra"
content_path = "./supabase/templates/confirmar-conta.html"

[auth.email.template.recovery]
subject = "Escolha uma palavra-passe nova"
content_path = "./supabase/templates/recuperar-palavra-passe.html"

[auth.email.template.email_change]
subject = "Confirme o seu novo e-mail no daLavra"
content_path = "./supabase/templates/mudar-email.html"
```

## 5. Outras definições de autenticação

- *Authentication → Sign In / Providers → Email*: **Confirm email** ligado; **Secure email
  change** ligado; **Minimum password length** = `8` (o formulário já pede 8).
- *Authentication → URL Configuration*:
  - **Site URL** = `NEXT_PUBLIC_SITE_URL` (ex.: `https://dalavra.ao`);
  - **Redirect URLs**: `https://dalavra.ao/auth/confirm**` e `http://localhost:3000/auth/confirm**`.
    Sem isto o Supabase ignora o `emailRedirectTo` e o `next` perde-se (a pessoa vai para o início).
- *Authentication → Attack Protection*: ligar **Leaked password protection** se o plano o
  permitir (o erro «palavra-passe fraca» já aparece em português).

## 6. Testar

1. Cria uma conta com um e-mail teu em `/criar-conta`: deve chegar «Confirme a sua conta» em
   português, com o remetente `daLavra`.
2. O botão abre `/auth/confirm?...` e entra na app já com sessão.
3. Em `/recuperar`, pede um link: abre `/nova-palavra-passe`; muda a palavra-passe e entra.
4. Abre o mesmo link outra vez: deve ir para `/entrar` com o aviso «O link expirou ou já foi usado».
5. No serviço de SMTP, confirma que os e-mails aparecem como entregues (e não em spam) no Gmail
   e no Outlook.
