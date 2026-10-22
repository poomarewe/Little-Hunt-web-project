# GitHub upload checklist

## Prepared locally

- Source code and lockfile; private environment files and uploads excluded.
- Self-contained 50-product seed with bundled photos and credits.
- Example environment configuration with empty secrets.
- GitHub Actions for type checking, tests, and production builds.

## Upload

1. Review `git status` and `git diff --cached --stat`.
2. Configure your own Git author name/email if needed.
3. Commit locally: `git commit -m "Initial Little Haunt storefront"`.
4. Create an empty GitHub repository. Choose public/private intentionally; do not initialize a second README there.
5. Add its URL: `git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git`.
6. Push: `git push -u origin main`.
7. Check the GitHub Actions run and clone the repository into a separate folder to follow the README setup.

Do not upload `.env`, runtime uploads, database exports, or the original class project using GitHub's browser uploader. Publishing source does not deploy the application.

## Before professor submission

Refresh the Thai manual and screenshots; add group names/student IDs; rehearse the 30-minute demo; verify the professor can access the API docs. These are separate from source upload preparation.
