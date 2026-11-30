# Jateen Yadav: portfolio

An interactive "playground" portfolio. Each project is a small demo visitors can play with:

1. **Load Balancer Arena**: race Round Robin, Least-Loaded and EMA-Predictive scheduling (simulation of the C load balancer).
2. **Ask the Pipeline**: follow a question through Gyaan Sarthi's retrieval steps to a cited answer (sample data).
3. **Who's in class?**: ClassCam attendance with role-based views and a correction flow (sample classroom).
4. **Risk assessment in one click**: the Tecnod8.AI risk-assessment flow (illustrative data).
5. **Toolbox constellation**: every tool, wired to the projects that used it.

Plain HTML, CSS and JavaScript. No build step, no frameworks. Light theme by default, dark theme with the moon button.

## Edit the content

Almost everything lives in **`js/data.js`**: name, email, links, the About text, the "Now" list, project links and all demo data.

- **Photo:** put a square image in `assets/img/` and set `photo: "assets/img/your-photo.jpg"`.
- **Resume:** replace `assets/resume.pdf`.
- **Hide a button:** set its link to `""`.

## Preview locally

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. (Double-clicking `index.html` also works.)

## Files

```
index.html              page structure
css/style.css           design tokens (light + dark), base layout, hero, about, contact
css/arena.css …         one stylesheet per playground
js/data.js              all editable content
js/main.js              shared helpers, nav, theme, hero animation, about, contact
js/play/*.js            one script per playground
js/toolbox.js           toolbox constellation
```

## Deploy to GitHub Pages

```bash
git init && git add . && git commit -m "Portfolio"
git branch -M main
git remote add origin https://github.com/jateen321/portfolio.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Deploy from a branch → main / (root)**. The site appears at `https://jateen321.github.io/portfolio/`.
