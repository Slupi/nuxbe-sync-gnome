import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class FluxPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings('org.gnome.shell.extensions.nuxbe-sync');

        // Create a preferences page
        const page = new Adw.PreferencesPage();
        window.add(page);

        // API Configuration Group
        const apiGroup = new Adw.PreferencesGroup({
            title: 'Flux API Configuration',
            description: 'Configure your Flux ERP connection',
        });
        page.add(apiGroup);

        // Flux URL Row
        const urlRow = new Adw.EntryRow({
            title: 'Flux URL',
            text: settings.get_string('flux-url'),
        });
        urlRow.connect('changed', (widget) => {
            settings.set_string('flux-url', widget.text);
        });
        apiGroup.add(urlRow);

        // Flux API Token Row
        const tokenRow = new Adw.PasswordEntryRow({
            title: 'API Token',
            text: settings.get_string('flux-token'),
        });
        tokenRow.connect('changed', (widget) => {
            settings.set_string('flux-token', widget.text);
        });
        apiGroup.add(tokenRow);

        // Refresh Settings Group
        const refreshGroup = new Adw.PreferencesGroup({
            title: 'Refresh Settings',
            description: 'Configure how often to refresh work time data',
        });
        page.add(refreshGroup);

        // Refresh Interval Row
        const refreshRow = new Adw.SpinRow({
            title: 'Refresh Interval',
            subtitle: 'Seconds between automatic refreshes',
            adjustment: new Gtk.Adjustment({
                lower: 10,
                upper: 300,
                step_increment: 5,
                page_increment: 10,
                value: settings.get_int('refresh-interval'),
            }),
        });
        refreshRow.connect('changed', (widget) => {
            settings.set_int('refresh-interval', widget.value);
        });
        refreshGroup.add(refreshRow);

        // Info Group
        const infoGroup = new Adw.PreferencesGroup({
            title: 'Information',
        });
        page.add(infoGroup);

        const infoLabel = new Gtk.Label({
            label: 'This extension displays your Flux ERP work time data in the GNOME top panel.\n\n' +
                   'To get your API token:\n' +
                   '1. Log in to your Flux ERP instance\n' +
                   '2. Go to your user settings\n' +
                   '3. Create a new personal access token\n' +
                   '4. Copy and paste it above',
            wrap: true,
            xalign: 0,
            margin_top: 12,
            margin_bottom: 12,
            margin_start: 12,
            margin_end: 12,
        });

        const infoRow = new Adw.PreferencesRow({
            child: infoLabel,
        });
        infoGroup.add(infoRow);
    }
}
