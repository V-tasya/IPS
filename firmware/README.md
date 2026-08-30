# Build and Upload

1. Install the **PlatformIO IDE** extension in VS Code.
2. Open the folder that contains `platformio.ini`.
3. Open the VS Code terminal: **Terminal > New Terminal**.
4. Build the required environment:

```bash
pio run -e development_tag
```

Available environments:

```text
development_tag
release_tag
development_anchor
release_anchor
```

5. Connect the ESP32 board via USB.
6. Upload the firmware using the same environment:

```bash
pio run -e development_tag -t upload
```

Replace `development_tag` with `release_tag`, `development_anchor`, or `release_anchor` when needed.

The build and upload progress is displayed in the terminal.
