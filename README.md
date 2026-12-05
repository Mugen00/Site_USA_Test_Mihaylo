# Нефритовый Раскол: Путь Небесного Пламени (Jade Shatter: Path of Heavenly Flame)

Дунхуа 3D Action-RPG / слешер от 3-го лица в духе *Phantom Blade Zero*, *Расколотая битвой синева небес (BTTH)* и *Devil May Cry 5* с полной 3D-моделью главного героя (Tripo 20k Quads + 2K PBR), скелетным ригом Blender Rigify, 12 боевыми/двигательными анимациями, архитектурой под *Unreal Engine 5.8.4* (C++, Enhanced Input, CommonUI, UMG, Slate, HLSL) и играбельным веб-движком на Three.js + TypeScript.

## Ключевая модель персонажа

- [`male_character_20k_quad_01a247ae.fbx`](male_character_20k_quad_01a247ae.fbx) — исходная высокодетализированная 3D-модель героя (Tripo 3D, 19 625 вершин, 99.7% quads, PBR текстура 2048×2048).
- [`assets/characters/build_tripo_animated_lin_xuan.py`](assets/characters/build_tripo_animated_lin_xuan.py) — воспроизводимый Blender 4.0 пайплайн: нормализация, генерация скелета Rigify, скиннинг (Anatomical 4-Bone Gaussian + Dual-Quaternion Preserve Volume + Corrective Smooth), 6 3D-оружий, запекание 12 анимаций в [`LinXuan_Animated.glb`](cloud-engine/public/models/LinXuan_Animated.glb) и экспорт для UE5.

## Боевые стили и 12 анимаций

1. **Рукопашный бой (`Unarmed_Combo`)** — низкий выпад *Gongbu* (по референсу), удар ладонью-тигром, хук и высокий удар ногой.
2. **Катана (`Katana_Slash01`, `Katana_Slash02`, `Katana_Guard_Low`, `Katana_Guard_Chudan`)** — верхняя диагональная стойка у виска, глубокий присед с клинком за плечом, прямая стойка *Chudan* и диагональный рассек.
3. **Парные Тонфу (`Tonfa_Flurry`)** — аутентичная скрестная стойка с дубинками вдоль предплечий и серия ударов.
4. **Парные Кинжалы Сай (`Sai_Combo`)** — вертикальная грудная защита и комбинированный блок «над головой + обратный нижний хват».
5. **Копьё / Гуаньдао (`Guandao_Sweep`)** — глубокий выпад с опущенным клинком полумесяца, алая кисть, тычковый шип и круговая рубящая серия.
6. **Перемещение и защита** — `Idle`, `Run`, `Ghoststep` (идеальное уклонение с замедлением времени), `Parry`.

## Структура репозитория

- [`male_character_20k_quad_01a247ae.fbx`](male_character_20k_quad_01a247ae.fbx) — оригинальный Tripo FBX персонажа.
- [`docs/GDD_RU.md`](docs/GDD_RU.md) — Game Design Document (мир, регионы, боевая механика, система культивации, боссы).
- [`assets/characters/`](assets/characters/build_tripo_animated_lin_xuan.py) — Blender 4.0 скрипт риггинга/анимации, текстуры 2K, экспортированный `LinXuan_Animated.glb` и сцена [`LinXuan_Tripo_Animated.blend`](assets/characters/LinXuan_Tripo_Animated.blend).
- [`ue5/`](ue5/JadeShatter.uproject) — проект Unreal Engine 5.8.4 (`BuildSettingsVersion.V7`, `Unreal5_8`):
  - `Source/JadeShatter/`: C++ логика (`AJadeCharacter`, `UCombatStyleComponent`, `UCultivationComponent`, `UJadeGameplayAbility`, `UJadeCommonHUDWidget`, `ABossBaseCharacter`).
  - `Content/Characters/LinXuan/`: экспортированный скелет `SK_LinXuan_Tripo.fbx`, статик-меши оружий (`SM_Katana`, `SM_Tonfa`, `SM_Sai`, `SM_GuandaoSpear`) и 12 `Anim_*.fbx`.
  - `Content/Shaders/M_CalligraphyInkWash.hlsl`: кастомный HLSL-шейдер туши и свечения для UMG / CommonUI.
  - `Scripts/setup_ue5_project.py`: скрипт автоимпорта ассетов, сокетов `hand_r_socket` / `hand_l_socket`, создания `BP_LinXuan` и ночной арены `/Game/Maps/L_RainCourtyard`.
- [`cloud-engine/`](cloud-engine/package.json) — 3D веб-движок (Three.js + TypeScript + Vite) с моделью Tripo и 5 стилями оружия.

## Запуск 3D веб-движка (`cloud-engine`)

```bash
cd cloud-engine
npm install
npm run dev -- --port 5173 --host
```

## Windows `.exe` Лаунчер и Сборка в Unreal Engine 5.8.4

- **Готовый Windows Установщик / Лаунчер**: [`installer/JadeShatter_UE5_Launcher.exe`](installer/JadeShatter_UE5_Launcher.exe) (исходник: [`installer/src/launcher.cpp`](installer/src/launcher.cpp)). На Windows x64 приложение скачивает все ресурсы из репозитория GitHub, автоматически находит `UE_5.8` (через реестр, `LauncherInstalled.dat` и стандартные пути), компилирует C++ модули, запускает автонастройку сцены `L_RainCourtyard` с моделью Tripo и 12 анимациями, а также позволяет упаковать автономный Shipping [`ue5/package_win64.bat`](ue5/package_win64.bat) или сразу запустить игру.

Ручная сборка на ПК с **Unreal Engine 5.8.4** и Visual Studio 2022 (17.14+) / Visual Studio 2026 (`MSVC v145`, Desktop C++ + Windows SDK):
1. Откройте `ue5/JadeShatter.uproject` в Unreal Engine 5.8.4 или запустите `ue5\package_win64.bat "C:\Program Files\Epic Games\UE_5.8"`.
2. Скрипт [`ue5/Scripts/setup_ue5_project.py`](ue5/Scripts/setup_ue5_project.py) импортирует `SK_LinXuan_Tripo.fbx`, оружия, все 12 анимаций, создаст сокеты рук и соберёт уровень `L_RainCourtyard` с `BP_JadeGameMode`.

## Управление

- `WASD` — Перемещение • `Пробел ×2` — Цингун (двойной прыжок)
- `Shift` — Призрачный шаг (Ghoststep) • `F` — Парирование золотых атак
- `ЛКМ / J` — Серия ударов (и Air-Juggle) • `ПКМ / K` — Тяжёлый подброс
- `1 / 2 / 3 / 4 / 5` или `Q` — `Кулак / Катана / Тонфу / Сай / Гуаньдао`
- `Z` — Стихия • `E / R / T` — Навыки Ядер • `V` — Домен Ша-Ци • `B` — Прорыв • `G` — Казнь • `Tab` — Lock-On • `F1–F3` — Боссы
