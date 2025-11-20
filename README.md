# Nuxbe Sync - Flux ERP Work Time Extension

A GNOME Shell extension that displays your Flux ERP work time data directly in the system tray with a custom Flux logo and real-time status indicators.

## Features

- **Custom Flux Logo**: Displays the Flux logo in the system tray, automatically themed for light/dark mode
- **Real-time Status Indicators**:
  - ▶ Play icon when work time is running
  - ⏸ Pause icon when on break
  - No indicator when not working
- **Real-time Work Time Tracking**: Shows today's, this week's, and this month's work hours
- **Work Status Display**: Indicates whether you're working, on pause, or off work
- **Task Tracking**: Shows currently running tasks
- **Automatic Refresh**: Configurable refresh interval (10-300 seconds)
- **Configurable**: Easy setup through GNOME settings UI

## Installation

### From Source

1. Clone this repository:
   ```bash
   git clone https://github.com/Slupi/nuxbe-sync-gnome.git
   cd nuxbe-sync-gnome
   ```

2. Install to your local extensions directory:
   ```bash
   mkdir -p ~/.local/share/gnome-shell/extensions/nuxbe-sync@slupi.com/
   cp -r * ~/.local/share/gnome-shell/extensions/nuxbe-sync@slupi.com/
   ```

3. Compile the settings schema:
   ```bash
   cd ~/.local/share/gnome-shell/extensions/nuxbe-sync@slupi.com/schemas
   glib-compile-schemas .
   ```

4. Restart GNOME Shell:
   - On X11: Press `Alt+F2`, type `r`, and press Enter
   - On Wayland: Log out and log back in

5. Enable the extension:
   ```bash
   gnome-extensions enable nuxbe-sync@slupi.com
   ```

## Configuration

### Getting Your API Token

1. Log in to your Flux ERP instance
2. Navigate to your user settings/profile
3. Create a new personal access token
4. Copy the token for use in the extension

### Setting Up the Extension

1. Click on the extension icon in the system tray
2. Click "Settings" in the menu
3. Enter your Flux URL (e.g., `https://flux.example.com`)
4. Enter your API token
5. Optionally adjust the refresh interval (default: 30 seconds)

## Usage

Once configured, the extension will:

- Display the Flux logo with status indicator in the system tray:
  - **Logo ▶**: Work time is running
  - **Logo ⏸**: On pause
  - **Logo only**: Not working
- Automatically fetch your work time data every 30 seconds (or your configured interval)
- Show the following when you click the icon:
  - **Work Status**: Whether you're working, on pause, or not working
  - **Task Status**: Currently running task (if any)
  - **Today**: Hours worked today
  - **Week**: Hours worked this week (Monday-Sunday)
  - **Month**: Hours worked this month

### Menu Status Text

- 🏃 **Arbeitszeit läuft**: Work time is currently running
- ⏸ **Pause**: You're on a break
- 🏖 **Keine laufende Arbeitszeit**: No work time running
- 🕐 **[Task Name]**: A task is being tracked
- 🚫 **Keine Zeiterfassung**: No task is being tracked

## How It Works

The extension:

1. Fetches work time data from the Flux ERP API endpoint: `/api/user/work-times`
2. Calculates hours worked for today, this week, and this month
3. Properly handles:
   - Running work times (calculates duration in real-time)
   - Pause times (subtracts from total work time)
   - Locked vs. unlocked work times
   - Daily work times vs. task-specific tracking

## Troubleshooting

### Extension doesn't appear in the tray

- Make sure you've restarted GNOME Shell
- Check if the extension is enabled: `gnome-extensions list --enabled | grep nuxbe-sync`
- View logs: `journalctl -f -o cat /usr/bin/gnome-shell`

### "Please configure Flux URL and API token" message

- Open the extension settings and enter your Flux URL and API token
- Make sure the URL doesn't have a trailing slash
- Verify your API token is valid

### Data not updating

- Check your internet connection
- Verify the Flux URL is accessible from your machine
- Check the GNOME Shell logs for error messages
- Try manually clicking "Refresh" in the menu

## Development

### File Structure

```
nuxbe-sync@slupi.com/
├── extension.js              # Main extension code
├── prefs.js                  # Preferences UI
├── metadata.json             # Extension metadata
├── stylesheet.css            # Custom styling
├── icons/
│   └── flux-logo.svg        # Custom Flux logo
├── schemas/
│   └── org.gnome.shell.extensions.nuxbe-sync.gschema.xml
├── .gitignore               # Git ignore file
└── README.md                # This file
```

### Recompiling Schema

If you modify the schema file:

```bash
cd ~/.local/share/gnome-shell/extensions/nuxbe-sync@slupi.com/schemas
glib-compile-schemas .
```

Then restart GNOME Shell.

## Security Note

**Important**: Never commit your Flux URL or API token to a public repository. These are stored in GSettings and are specific to your installation. The extension configuration is stored system-wide and not included in the repository.

## Requirements

- GNOME Shell 45 or later
- Access to a Flux ERP instance with API access
- Valid Flux ERP API token

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

GPL-2.0-or-later

## Credits

Work time calculation logic based on Flux ERP time tracking specifications.
