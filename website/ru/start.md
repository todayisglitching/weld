# Первый аддон

## Установка компилятора

Нужны Node.js от 22.18, Git, pnpm и `luac5.1` либо LuaJIT. Игрокам Node.js не нужен. В каталоге исходников Weld выполните

```sh
pnpm install --frozen-lockfile
pnpm add -g .
weld doctor
```

Если глобальная установка недоступна, замените `weld` на `node /полный/путь/к/weld/bin/weld.mjs`. Руководство описывает Weld 2.0.

## Создание и проверка

Перейдите в каталог за пределами рабочего пространства Weld и выполните

```sh
weld new hello-world --sdk
cd hello-world
```

Для обычного TS→GLua аддона без SDK используйте `weld new hello-world`.
Флаг `--sdk` только выбирает шаблон с декораторами. Подключайте нужные
библиотеки через `weld add weld-<пакет>`. Weld не зависит от DarkRP.


Замените `src/index.ts` примером клиентской команды.

<<< @/../examples/hello-world/src/index.ts

```sh
weld check
weld build --release --analyze
```

Укажите точку входа и зависимости в `Weld.toml`. Weld сам обновляет `tsconfig.json`. В `dist/hello-world/lua/` появятся загрузчик и файлы обеих сторон.

## Запуск в игре

Скопируйте каталог `dist/hello-world` целиком в `garrysmod/addons` тестовой установки. Запустите игру и выполните `weld_hello` в консоли клиента. Появится сообщение `Hello from Weld!`. Для автоматической установки используйте [weld dev](./cli) с отдельным тестовым каталогом.
