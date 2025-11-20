/* extension.js
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

import GObject from 'gi://GObject';
import St from 'gi://St';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup';

import {Extension, gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const FluxIndicator = GObject.registerClass(
class FluxIndicator extends PanelMenu.Button {
    _init(settings, extensionPath) {
        super._init(0.0, _('Flux Work Times'));

        this._settings = settings;
        this._extensionPath = extensionPath;
        this._httpSession = new Soup.Session();
        this._timeoutId = null;
        this._workTimeData = null;
        this._isRunning = false;
        this._isPaused = false;

        // Create container for icon and indicator
        this._box = new St.BoxLayout({
            style_class: 'panel-status-menu-box',
        });

        // Create main Flux icon using custom SVG
        const iconPath = `${this._extensionPath}/icons/flux-logo.svg`;
        const gicon = Gio.FileIcon.new(Gio.File.new_for_path(iconPath));
        this._icon = new St.Icon({
            gicon: gicon,
            style_class: 'system-status-icon',
            icon_size: 16,
        });

        // Apply theme color to the icon
        this._icon.add_style_class_name('flux-icon');

        this._box.add_child(this._icon);

        // Create status indicator (play/pause)
        this._statusIndicator = new St.Label({
            text: '',
            style_class: 'flux-status-indicator',
            y_align: 2, // Clutter.ActorAlign.CENTER
        });
        this._box.add_child(this._statusIndicator);

        this.add_child(this._box);

        // Create menu items
        this._createMenuItems();

        // Start fetching data
        this._refresh();
        this._setupRefreshTimer();

        // Listen for settings changes
        this._settingsChangedId = this._settings.connect('changed', () => {
            this._refresh();
            this._setupRefreshTimer();
        });
    }

    _createMenuItems() {
        // Work status section
        this._workStatusItem = new PopupMenu.PopupMenuItem(_('Loading...'), {
            reactive: false,
        });
        this.menu.addMenuItem(this._workStatusItem);

        // Task status section
        this._taskStatusItem = new PopupMenu.PopupMenuItem(_('Loading...'), {
            reactive: false,
        });
        this.menu.addMenuItem(this._taskStatusItem);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        // Hours section
        this._todayItem = new PopupMenu.PopupMenuItem(_('Today: --'), {
            reactive: false,
        });
        this.menu.addMenuItem(this._todayItem);

        this._weekItem = new PopupMenu.PopupMenuItem(_('Week: --'), {
            reactive: false,
        });
        this.menu.addMenuItem(this._weekItem);

        this._monthItem = new PopupMenu.PopupMenuItem(_('Month: --'), {
            reactive: false,
        });
        this.menu.addMenuItem(this._monthItem);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        // Refresh button
        let refreshItem = new PopupMenu.PopupMenuItem(_('Refresh'));
        refreshItem.connect('activate', () => {
            this._refresh();
        });
        this.menu.addMenuItem(refreshItem);

        // Settings button
        let settingsItem = new PopupMenu.PopupMenuItem(_('Settings'));
        settingsItem.connect('activate', () => {
            this.menu.close();
            // Open extension preferences
            try {
                Gio.DBus.session.call(
                    'org.gnome.Shell.Extensions',
                    '/org/gnome/Shell/Extensions',
                    'org.gnome.Shell.Extensions',
                    'OpenExtensionPrefs',
                    new GLib.Variant('(ssa{sv})', ['nuxbe-sync@slupi.com', '', {}]),
                    null,
                    Gio.DBusCallFlags.NONE,
                    -1,
                    null
                );
            } catch (e) {
                log('Error opening preferences: ' + e);
            }
        });
        this.menu.addMenuItem(settingsItem);
    }

    _setupRefreshTimer() {
        if (this._timeoutId) {
            GLib.source_remove(this._timeoutId);
            this._timeoutId = null;
        }

        const interval = this._settings.get_int('refresh-interval');
        this._timeoutId = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT,
            interval,
            () => {
                this._refresh();
                return GLib.SOURCE_CONTINUE;
            }
        );
    }

    _refresh() {
        const url = this._settings.get_string('flux-url');
        const token = this._settings.get_string('flux-token');

        if (!url || !token) {
            this._updateMenuWithError(_('Please configure Flux URL and API token in settings'));
            return;
        }

        this._fetchWorkTimes(url, token);
    }

    async _fetchWorkTimes(baseUrl, apiToken) {
        try {
            const apiUrl = `${baseUrl}/api/user/work-times?sort=-started_at&per_page=500`;

            const message = Soup.Message.new('GET', apiUrl);
            message.request_headers.append('Authorization', `Bearer ${apiToken}`);
            message.request_headers.append('Accept', 'application/json');

            this._httpSession.send_and_read_async(
                message,
                GLib.PRIORITY_DEFAULT,
                null,
                (session, result) => {
                    try {
                        const bytes = session.send_and_read_finish(result);

                        if (message.status_code !== 200) {
                            throw new Error(`API returned status ${message.status_code}`);
                        }

                        const decoder = new TextDecoder('utf-8');
                        const responseText = decoder.decode(bytes.get_data());
                        const data = JSON.parse(responseText);

                        this._processWorkTimeData(data);
                    } catch (e) {
                        log('Error fetching work times: ' + e);
                        this._updateMenuWithError(_('Failed to fetch data: ') + e.message);
                    }
                }
            );
        } catch (e) {
            log('Error in _fetchWorkTimes: ' + e);
            this._updateMenuWithError(_('Error: ') + e.message);
        }
    }

    _processWorkTimeData(apiResponse) {
        const now = GLib.DateTime.new_now_local();
        const todayStart = GLib.DateTime.new_local(
            now.get_year(),
            now.get_month(),
            now.get_day_of_month(),
            0, 0, 0
        );

        // Calculate week start (Monday)
        const dayOfWeek = now.get_day_of_week(); // 1 = Monday, 7 = Sunday
        const daysFromMonday = dayOfWeek - 1;
        const weekStart = todayStart.add_days(-daysFromMonday);

        // Month start
        const monthStart = GLib.DateTime.new_local(
            now.get_year(),
            now.get_month(),
            1,
            0, 0, 0
        );

        let todayHours = 0;
        let weekHours = 0;
        let monthHours = 0;
        let runningDailyWork = false;
        let isOnPause = false;
        let runningTask = null;
        let pauseStartedAt = null;

        const workTimes = apiResponse.data.data;

        // First pass: check for running work times
        for (const workTime of workTimes) {
            if (!workTime.is_locked && !workTime.ended_at) {
                if (workTime.is_daily_work_time && workTime.is_pause) {
                    isOnPause = true;
                    pauseStartedAt = GLib.DateTime.new_from_iso8601(workTime.started_at, null);
                } else if (workTime.is_daily_work_time && !workTime.is_pause) {
                    runningDailyWork = true;
                } else if (!workTime.is_daily_work_time) {
                    runningTask = workTime.name;
                }
            }
        }

        // Collect pause durations
        let todayPauseMs = 0;
        let weekPauseMs = 0;
        let monthPauseMs = 0;

        for (const workTime of workTimes) {
            if (!workTime.is_daily_work_time || !workTime.is_pause) {
                continue;
            }

            const started = GLib.DateTime.new_from_iso8601(workTime.started_at, null);
            if (!started) continue;

            let pauseDurationMs = Math.abs(workTime.total_time_ms || 0);

            // If running pause, calculate current duration
            if (!workTime.is_locked && !workTime.ended_at) {
                const duration = now.difference(started) / 1000; // microseconds to milliseconds
                pauseDurationMs = duration;
            }

            if (started.compare(monthStart) >= 0) {
                monthPauseMs += pauseDurationMs;
            }
            if (started.compare(weekStart) >= 0) {
                weekPauseMs += pauseDurationMs;
            }
            if (started.compare(todayStart) >= 0) {
                todayPauseMs += pauseDurationMs;
            }
        }

        // Process work times (excluding pauses)
        for (const workTime of workTimes) {
            if (!workTime.is_daily_work_time || workTime.is_pause) {
                continue;
            }

            const started = GLib.DateTime.new_from_iso8601(workTime.started_at, null);
            if (!started) continue;

            let timeMs = workTime.total_time_ms || 0;

            // If running work time, calculate current duration
            if (!workTime.is_locked && !workTime.ended_at) {
                const endTime = pauseStartedAt || now;
                const duration = endTime.difference(started) / 1000; // microseconds to milliseconds
                timeMs = duration;
            }

            const hours = timeMs / 1000 / 60 / 60;

            if (started.compare(monthStart) >= 0) {
                monthHours += hours;
            }
            if (started.compare(weekStart) >= 0) {
                weekHours += hours;
            }
            if (started.compare(todayStart) >= 0) {
                todayHours += hours;
            }
        }

        // Subtract pause durations
        todayHours -= todayPauseMs / 1000 / 60 / 60;
        weekHours -= weekPauseMs / 1000 / 60 / 60;
        monthHours -= monthPauseMs / 1000 / 60 / 60;

        // Build status texts
        let workStatusText;
        if (isOnPause) {
            workStatusText = '⏸ Pause';
            this._isPaused = true;
            this._isRunning = false;
        } else if (runningDailyWork) {
            workStatusText = '🏃 Arbeitszeit läuft';
            this._isRunning = true;
            this._isPaused = false;
        } else {
            workStatusText = '🏖 Keine laufende Arbeitszeit';
            this._isRunning = false;
            this._isPaused = false;
        }

        let taskStatusText;
        if (runningTask) {
            taskStatusText = `🕐 ${runningTask}`;
        } else {
            taskStatusText = '🚫 Keine Zeiterfassung';
        }

        this._updateMenu(workStatusText, taskStatusText, todayHours, weekHours, monthHours);
        this._updateStatusIndicator();
    }

    _updateMenu(workStatus, taskStatus, todayHours, weekHours, monthHours) {
        this._workStatusItem.label.text = workStatus;
        this._taskStatusItem.label.text = taskStatus;
        this._todayItem.label.text = _('Today: ') + todayHours.toFixed(1) + 'h';
        this._weekItem.label.text = _('Week: ') + weekHours.toFixed(1) + 'h';
        this._monthItem.label.text = _('Month: ') + monthHours.toFixed(1) + 'h';
    }

    _updateStatusIndicator() {
        if (this._isPaused) {
            // Show pause indicator
            this._statusIndicator.text = ' ⏸';
            this._statusIndicator.show();
        } else if (this._isRunning) {
            // Show play indicator
            this._statusIndicator.text = ' ▶';
            this._statusIndicator.show();
        } else {
            // Hide indicator when not working
            this._statusIndicator.hide();
        }
    }

    _updateMenuWithError(errorMessage) {
        this._workStatusItem.label.text = errorMessage;
        this._taskStatusItem.label.text = '';
        this._todayItem.label.text = _('Today: --');
        this._weekItem.label.text = _('Week: --');
        this._monthItem.label.text = _('Month: --');
    }

    destroy() {
        if (this._timeoutId) {
            GLib.source_remove(this._timeoutId);
            this._timeoutId = null;
        }

        if (this._settingsChangedId) {
            this._settings.disconnect(this._settingsChangedId);
            this._settingsChangedId = null;
        }

        super.destroy();
    }
});

export default class FluxExtension extends Extension {
    enable() {
        this._settings = this.getSettings('org.gnome.shell.extensions.nuxbe-sync');
        this._indicator = new FluxIndicator(this._settings, this.path);
        Main.panel.addToStatusArea(this.uuid, this._indicator);
    }

    disable() {
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
        this._settings = null;
    }
}
