# GitHub Release & GitHub Pages — Publishing Guide

## Published release status

**Published and verified on 7 December 2026.**

| Resource | Verified URL |
| --- | --- |
| Repository | https://github.com/abdulwahidahmed948-ctrl/NOOR-MOTION-PRO |
| Website | https://abdulwahidahmed948-ctrl.github.io/NOOR-MOTION-PRO/ |
| Release | https://github.com/abdulwahidahmed948-ctrl/NOOR-MOTION-PRO/releases/tag/v2.4.0 |
| Direct ZIP | https://github.com/abdulwahidahmed948-ctrl/NOOR-MOTION-PRO/releases/download/v2.4.0/noor-motion-pro-2.4.0.zip |

- Repository visibility: **public**
- GitHub Pages source: **main / docs**
- GitHub Pages status: **built**
- Release tag: **v2.4.0**
- Release asset: **noor-motion-pro-2.4.0.zip**
- Asset size: **392,555 bytes**
- SHA-256: `1FC43257B4F21CAB2554B6B3696B9F9BE6C3051EDD117BF3635221F7C90C51E7`
- Unauthenticated download verified: **HTTP 200**, checksum matches.
- Developer credit: **Designed & Developed by Ahmed Abdulwahid**

The commands below are retained as a reproducible publishing record. The project is already published; do not repeat them unless creating a new release.

---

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
