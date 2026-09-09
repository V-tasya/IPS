# Firmware (PlatformIO)

## Configurations

| Config |
|---|
| `esp32_development_tag` |
| `esp32_release_tag` |
| `esp32_development_anchor` |
| `esp32_release_anchor` |

## Scripts

Run from `firmware/`:

| Script | Command | What it does |
|---|---|---|
| pio check | `pio check -e <config>` | lint |
| pio run | `pio run -e <config>` | compile project |
| pio upload | `pio run -t upload -e <config>` | upload firmware |

Multiple configs: `-e config1 -e config2`

Works with any command: `pio check -e config1 -e config2`, `pio run -e config1 -e config2`, etc.

If `-e config` is not specified, default configs will be used: `esp32_development_tag`, `esp32_release_tag`

## Lint

- `pio check` — lint default configs
- `pio check -e <config>` — lint specific config

### Linting Tool

Linting is performed using **cppcheck** with the following flags:

```ini
cppcheck: 
    --inline-suppr 
    --enable=performance
    --suppress=unusedFunction 
    --suppress=*:*.pio/libdeps/* 
    --error-exitcode=1
    --std=c++17
    --max-configs=1
    -j 4
```

- `--inline-suppr` — allows suppressing errors via comments in code
- `--enable=performance` — check for performance issues
- `--suppress=unusedFunction` — ignore unused functions (`setup()`, `loop()`, etc.)
- `--suppress=*:*.pio/libdeps/*` — ignore external dependencies
- `--error-exitcode=1` — exit with code 1 on errors
- `--std=c++17` — C++17 standard
- `--max-configs=1` — analyze single config
- `-j 4` — use 4 threads

Full configuration is in `platformio.ini` under `[env]` section.

## Firmware

- `*.bin` — compiled firmware binaries
- `*.elf` — executable files