# Manual Verification Checklist

## Before You Start

```powershell
npm install
npm run verify
npm run desktop
```

The `desktop` script clears `ELECTRON_RUN_AS_NODE` automatically before launch.

## Acceptance Steps

### 1. Verify bilingual UI

- Open the app.
- Use the native top menu `语言` / `Language` to switch between `中文` and `English`.

Expected result:

- The top menu labels such as `文件 / 编辑 / 视图 / 语言 / 窗口 / 帮助` or `File / Edit / View / Language / Window / Help` update immediately.
- The shell title, form labels, buttons, runtime panel, and target-path labels switch language immediately.
- The selected language stays the same after closing and reopening the app.

### 2. Create a Claude profile

- Enter a display name such as `Claude Primary`.
- Choose `Claude`.
- Keep or edit the default HTTPS API base URL.
- Enter an API key.
- Optionally edit the `Claude JSON config` / `Claude JSON 配置` text area to keep extra settings such as model or permissions.
- Click `新增配置` or `New profile`.

Expected result:

- A success banner appears.
- The new profile card is visible in the list.
- The profile is stored without exposing the raw key outside the edit form.

### 2.5 Import local defaults in an empty app

- Start with no saved profiles.
- Click `导入本地默认配置` or `Import local defaults`.

Expected result:

- The app imports usable local Claude and/or Codex configuration into saved profiles.
- Imported profiles appear in the list with the detected API base URL values.
- The app does not overwrite the live client files during import.

### 2.6 Import the missing provider only

- Keep a saved Claude profile in the app.
- Ensure local Codex files exist on disk.
- Click `导入缺失的本地配置` or `Import missing local profiles`.

Expected result:

- The app imports Codex without complaining that Claude already exists.
- Existing Claude profiles remain unchanged.

### 3. Create a Codex profile

- Click `New profile`.
- Enter a display name such as `Codex Primary`.
- Choose `Codex`.
- Keep or edit the default HTTPS API base URL.
- Enter an API key.
- Optionally edit the `Codex TOML config` / `Codex TOML 配置` text area to keep model, features, or sandbox settings.
- Save the profile.

Expected result:

- The Codex profile appears alongside the Claude profile.
- Both profiles can be selected for editing.

### 4. Validate form errors

- Start a new profile.
- Leave `Display name` empty, enter a non-HTTPS API URL, or break the JSON/TOML editor content.
- Click the save button.

Expected result:

- The form refuses to save.
- Field-level validation errors are shown.

### 5. Activate Claude and verify real file sync

- Click `Activate` on the Claude profile.
- Open the path shown in the target panel for `Claude settings.json`.

Expected result:

- Claude is marked as active.
- The runtime panel updates with the active provider and switch timestamp.
- `effective-config.json` is updated.
- `~/.claude/settings.json` contains `env.ANTHROPIC_AUTH_TOKEN` and `env.ANTHROPIC_BASE_URL`.
- Existing unrelated fields in `settings.json` are still present.

### 6. Activate Codex and verify real file sync

- Click `Activate` on the Codex profile.
- Open the paths shown for `Codex auth.json` and `Codex config.toml`.

Expected result:

- Codex becomes active.
- `~/.codex/auth.json` contains `OPENAI_API_KEY`.
- `~/.codex/config.toml` sets `model_provider = "custom"` and updates `[model_providers.custom]`.
- Existing unrelated TOML sections remain intact.

### 7. Restart and confirm restore

- Close the app window.
- Run `npm run desktop` again.

Expected result:

- The previously active profile is still shown as active.
- The last switch result is still visible.
- The selected UI language is restored.

### 8. Edit a profile

- Select an existing profile card.
- Change the base URL or display name.
- Re-enter the API key.
- Update the provider-specific JSON or TOML editor.
- Save the profile.

Expected result:

- The profile updates successfully.
- The edit form shows the current API key directly instead of clearing it.
- The provider-specific JSON or TOML content is preserved and reloaded in the editor.
- If the edited profile is currently active, the corresponding live client files update immediately after save.

### 9. Delete a non-active profile

- Select a profile that is not active.
- Click `Delete`.
- Confirm the prompt.

Expected result:

- The profile disappears from the list.
- The app does not crash.

### 10. Active-profile delete protection

- Select the currently active profile.

Expected result:

- The `Delete` button is disabled.

## Optional File Checks

After activation, inspect these files under Electron `userData/cc-switch`:

- `storage/profiles.json`
- `runtime/effective-config.json`
- `runtime/providers/claude.json`
- `runtime/providers/codex.json`

Expected result:

- Metadata is present in `profiles.json`.
- The active configuration is present in `effective-config.json`.
- API keys are not stored in plain text inside profile metadata.
