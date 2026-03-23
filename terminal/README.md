# PearBareChat Terminal

FYR same as https://docs.pears.com/guides/making-a-pear-terminal-app

## Prerequisite

Need pear runtime installed

`npm i -g pear`

On Windows, also make sure the Pear runtime bin directory is on `PATH`:

`C:\Users\Work Station\AppData\Roaming\pear\bin`

If Pear prints the runtime warning, repair it with:

```sh
pear run pear://runtime
```

## Setup

```sh
npm install
```

## Run

To test this chat app, in one terminal run `pear run --dev .`

On Windows, Pear may fail when the project lives under a path with spaces such as
`C:\Users\Work Station\...`. If you see `ERR_INVALID_PROJECT_DIR`, run the same
project from a no-space alias path such as a junction:

```powershell
cmd /c mklink /J C:\pearchat C:\Users\WORKST~1\DevelopmentAvecto\PearBareChat
cd C:\pearchat\terminal
pear run --dev .
```

```sh
> pear run --dev .
[info] Created new chat room: a1b2c35fbeb452bc900c5a1c00306e52319a3159317312f54fe5a246d634f51a
```

In another terminal use this key as input

```sh
pear run --dev . a1b2c35fbeb452bc900c5a1c00306e52319a3159317312f54fe5a246d634f51a
```
