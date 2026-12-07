# GitHub Release & GitHub Pages — Publishing Guide

## Current environment status

- Git and GitHub CLI were installed with `winget`:
  - `C:\Program Files\Git\cmd\git.exe`
  - `C:\Program Files\GitHub CLI\gh.exe`
- No Git repository exists yet in the project folder.
- No Git remote is configured.
- `gh auth status` reports: **not logged into any GitHub host**.
- No `GH_TOKEN` or `GITHUB_TOKEN` environment variable is present.

## Sign in to GitHub (browser)

Open a new PowerShell window so the updated PATH is loaded, then run:

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" auth login --hostname github.com --git-protocol https --web
```

Choose:

1. **GitHub.com**
2. **HTTPS** as the Git protocol
3. **Login with a web browser**
4. Copy the one-time code shown in the terminal.
5. Authorize GitHub in the browser.
6. Verify:

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" auth status
```

No password or personal access token needs to be shared in chat. The browser flow stores the credential in the system credential store.

After authentication succeeds, the repository can be created, pushed, the release published and GitHub Pages enabled.

---

The project was inspected and **no Git repository, remote or GitHub authentication was present** in this environment. Nothing has been published.

Everything required to publish is prepared locally:

- Website: `docs/index.html`
- Production package: `dist/noor-motion-pro-2.4.0.zip`
- Website-hosted package: `docs/downloads/noor-motion-pro-2.4.0.zip`
- Release notes: `RELEASE_NOTES_2.4.0.md`

## 1. Create the repository

From the project folder:

```powershell
cd "C:\Users\NOOR\Desktop\Noor Motion Pro\com.noor.motionpro"
git init
git branch -M main
git add .
git commit -m "Release NOOR MOTION PRO 2.4.0"
```

Create an empty repository on GitHub, then connect it. Replace the placeholders with the real account and repository name:

```powershell
git remote add origin https://github.com/<account>/<repository>.git
git push -u origin main
```

Do not use a placeholder URL as a public download link.

## 2. Enable GitHub Pages

In the repository:

1. Open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Branch: `main`.
4. Folder: `/docs`.
5. Save.

Alternatively with the GitHub CLI:

```powershell
gh api -X POST "repos/<account>/<repository>/pages" -f source[branch]=main -f source[path]=/docs
```

The site entry point is `docs/index.html`. The `docs/.nojekyll` file prevents unnecessary Jekyll processing.

After Pages finishes deploying, the project site URL will be based on the real account and repository, for example:

```text
https://<account>.github.io/<repository>/
```

This URL is intentionally not invented here.

## 3. Create the GitHub Release

Using the GitHub CLI:

```powershell
gh release create v2.4.0 "dist/noor-motion-pro-2.4.0.zip" `
  --title "NOOR MOTION PRO 2.4.0" `
  --notes-file RELEASE_NOTES_2.4.0.md
```

Or use the GitHub web UI:

1. Open **Releases → Draft a new release**.
2. Tag: `v2.4.0`.
3. Title: `NOOR MOTION PRO 2.4.0`.
4. Attach `dist/noor-motion-pro-2.4.0.zip`.
5. Paste the contents of `RELEASE_NOTES_2.4.0.md`.
6. Publish.

The release asset URL will follow this real pattern only after publication:

```text
https://github.com/<account>/<repository>/releases/download/v2.4.0/noor-motion-pro-2.4.0.zip
```

## 4. Point the website at the release asset (optional)

The current download buttons point to the package hosted beside the website:

```text
downloads/noor-motion-pro-2.4.0.zip
```

That link works immediately when `docs/` is published. To use the GitHub Release asset instead, replace both download links in `docs/index.html`:

```html
href="downloads/noor-motion-pro-2.4.0.zip"
```

with the real release asset URL after publishing. Re-deploy Pages after the edit.

## 5. Final public checklist

- [ ] Repository pushed to GitHub.
- [ ] Pages enabled from `main` / `/docs`.
- [ ] `docs/index.html` loads and the logo appears.
- [ ] Download ZIP returns a valid archive.
- [ ] Release `v2.4.0` published with the ZIP asset.
- [ ] README and release notes match the published version.
- [ ] Developer credit reads exactly: **Designed & Developed by Ahmed Abdulwahid**.
