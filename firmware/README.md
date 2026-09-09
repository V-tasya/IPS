# Firmware ( PlatformIO )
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
| pio check | `pio check -e <config> --skip-packages` | lint |
| pio run | `pio run -e <config>` | compile project |
| pio upload | `pio run -t upload -e <config>` | upload firmware |

Multiple configs: `pio check -e config1 -e config2`


## Lint

- `pio check -e <config>` — lint code
