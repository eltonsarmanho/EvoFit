# EvoFit

App de celular (React Native, Expo SDK 58 e TypeScript) para o aluno acompanhar os treinos: seguir o ciclo prescrito, executar o treino com ou sem internet, rever o diário e ver a evolução. O app não tem servidor próprio e usa a API da plataforma EvoFit.

## Instalar

Requisitos: Node.js, npm e o app Expo Go no celular.

```bash
npm install
cp .env.example .env
```

Em `.env`, aponte `EXPO_PUBLIC_API_URL` para a API. Com o celular na mesma rede: `http://<IP-do-computador>:8000/api`. Esse valor vai dentro do app, então nunca guarde segredos nele. O `.env` não entra no repositório.

## Rodar

```bash
npx expo start --lan
```

Leia o QR code com o Expo Go. Use `--tunnel` se o celular estiver em outra rede. A conexão do relógio Polar precisa de um app instalado (APK) ou de um endereço de retorno configurado no servidor.

## Testar

```bash
npm run typecheck
npm run lint
npm test
npx expo-doctor
```

Ponta a ponta, com o [Maestro](https://docs.maestro.dev) e um Android com o app instalado:

```bash
maestro test -e EMAIL=<conta de teste> -e PASSWORD=<senha> .maestro/main-flow.yaml
```

Use só uma conta de teste em um servidor de teste, nunca dados de um aluno. O arquivo do roteiro diz o que esse treino de teste precisa ter.

## Gerar o build

```bash
npx eas-cli build --platform android --profile preview      # APK para instalar direto
npx eas-cli build --platform android --profile production   # versão para a loja
```

`EXPO_PUBLIC_API_URL` precisa existir no [ambiente do EAS](https://docs.expo.dev/eas/environment-variables/) usado pelo perfil e começar com `https://`. Sem isso o build de homologação ou de produção é interrompido.

## Vídeos dos exercícios

Orientação a quem monta os treinos:

- prefira vídeos do YouTube com legenda em português;
- escreva no exercício uma instrução completa, que baste para quem não vê ou não ouve o vídeo.

## Como o projeto é desenvolvido

Cada funcionalidade tem sua especificação em `.specs/features/` e as decisões ficam em `.specs/STATE.md`. As convenções do código estão em `CLAUDE.md`.
