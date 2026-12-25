// One capture recipe per repo: how to run it and what to record.
// `kind` decides the media on the card (see src/components/projects/ProjectMedia.tsx):
//   browser  desktop still in a browser frame + phone inset + hover clip
//   game     like browser, but the clip is the gameplay
//   window   real Swing window(s) captured under Xvfb in Docker
//   terminal a scripted console session recorded as an animated SVG
//   figure   a real result figure from the project + one key number
//   slider   before/after images from the project's own report
//   pages    stacked previews of real pages
//   layout   an Android layout rendered as a "layout preview"
//   stills   real images from the repo (no runnable build)
//   flow     an animated illustration of what a script does (labelled as such)
//   diagram  fallback: the project's flow diagram (it could not be run)
//
// Each recipe only runs code from the repo itself; personal data never goes
// into a capture (sample databases use made-up names).

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";
import { join } from "node:path";
import { buildInDocker, dockerImage, dockerRun, run, scratch, serveStatic, toWebp, waitForUrl, CACHE } from "./lib.mjs";
import { captureWindows } from "./desktop.mjs";
import { captureTerminal } from "./terminal.mjs";

const wait = (page, ms) => page.waitForTimeout(ms);

/** Moves the visible mouse smoothly so clicks read well in a clip. */
async function clickSlow(page, selector, { pause = 450 } = {}) {
  const el = page.locator(selector).first();
  await el.scrollIntoViewIfNeeded();
  const box = await el.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  await el.click();
  await wait(page, pause);
}

/** Types like a person, for clips. */
async function typeSlow(page, selector, text) {
  await page.locator(selector).first().click();
  await page.keyboard.type(text, { delay: 90 });
}

export const RECIPES = {
  // ------------------------------------------------------------------ web apps
  "INFO-VIZ": {
    kind: "browser",
    serve: { static: "." },
    path: "/index.html",
    seed: 7, // the quiz shuffles its questions; a fixed seed keeps the clip the same
    async play(page) {
      // Answers one question (multi-answer questions need "Submit" as well).
      const answer = async (n) => {
        await clickSlow(page, `#opts-list > .option-row:nth-child(${n})`, { pause: 500 });
        if (await page.locator("#submit-multi-btn").count()) await clickSlow(page, "#submit-multi-btn", { pause: 300 });
        await wait(page, 900);
      };
      await clickSlow(page, "#start-quiz-btn", { pause: 900 });
      await answer(2);
      await clickSlow(page, "#next-btn", { pause: 800 });
      await answer(1);
    },
  },

  SLU: {
    kind: "browser",
    serve: { static: "." },
    path: "/slu_classroom.html",
    clock: "2026-08-20T10:00:00", // while the course ran, so the exam countdown is positive
    async play(page) {
      await clickSlow(page, "text=2. Sampling a real tone", { pause: 1100 });
      await clickSlow(page, "text=3. Nyquist & aliasing", { pause: 1100 });
      await clickSlow(page, "text=Frequency Domain Intuition", { pause: 1500 });
    },
  },

  "my-tralive-netlifyapp": {
    kind: "browser",
    serve: { static: ".", fallback: "index.html" },
    path: "/",
    async prepare(page) {
      await wait(page, 4500); // the app shows a loading animation first
    },
    async play(page) {
      // A slow, even scroll down the page.
      for (let i = 0; i < 40; i++) {
        await page.mouse.wheel(0, 45);
        await wait(page, 110);
      }
    },
  },

  "Dynamic-Country-Explorer": {
    kind: "browser",
    serve: { static: "." },
    path: "/index.html",
    // The course API this page was written for no longer answers, so the
    // capture serves the same two requests from public open data (country
    // facts from mledoze/countries, 2023 population from the World Bank),
    // shaped like the fields the page reads. The page code is unchanged.
    async routes(context) {
      const countries = await (await fetch("https://raw.githubusercontent.com/mledoze/countries/master/countries.json")).json();
      const wb = await (await fetch("https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&date=2023&per_page=400")).json();
      const population = Object.fromEntries(wb[1].map((r) => [r.countryiso3code, r.value]));
      const all = countries.filter((c) => population[c.cca3] && c.area > 0);
      const regions = [...new Set(all.map((c) => c.region))].sort();
      await context.route(/country-data\/countries\/regions$/, (route) => route.fulfill({ body: JSON.stringify(regions) }));
      await context.route(/country-data\/countries\/region\/(.+)$/, (route) => {
        const region = decodeURIComponent(route.request().url().split("/").pop());
        const rows = all
          .filter((c) => c.region === region)
          .sort((x, y) => x.name.common.localeCompare(y.name.common))
          .map((c) => ({
            code: c.cca3,
            flag: `https://flagcdn.com/w80/${c.cca2.toLowerCase()}.png`,
            name: c.name.common,
            capital: (c.capital ?? [""])[0],
            population: population[c.cca3],
            area: c.area,
          }));
        return route.fulfill({ body: JSON.stringify(rows) });
      });
    },
    async prepare(page) {
      await page.selectOption("#regionSelect", "Europe");
      await wait(page, 1500);
    },
    async play(page) {
      await page.selectOption("#regionSelect", "Asia");
      await wait(page, 1400);
      const search = page.locator("input").first();
      await search.click();
      await page.keyboard.type("ja", { delay: 220 });
      await clickSlow(page, "button:has-text('Search')", { pause: 1800 });
    },
  },

  "E-Commerce-Clothing": {
    kind: "browser",
    // The shop front end (Create React App 4, so Node 16). Its product grid
    // asks the Express API on localhost:5000, which is not started: no
    // product data is invented, so the capture shows the static parts
    // (hero slider, categories, newsletter, footer).
    async start({ repo }) {
      const built = buildInDocker(repo, { sub: "client", image: "node:16" });
      return serveStatic(built, { fallback: "index.html" });
    },
    path: "/",
    async prepare(page) {
      // The hero slider's images (on imgbb) are gone, so start at the
      // category section, whose photos still load.
      await page.evaluate(() => window.scrollTo(0, 700));
      await wait(page, 1500);
    },
    async play(page) {
      for (let i = 0; i < 30; i++) {
        await page.mouse.wheel(0, 30);
        await wait(page, 120);
      }
      await wait(page, 500);
    },
  },

  "Fintech-Lending-Application": {
    kind: "browser",
    // The React (Vite) front end. The Express API needs MongoDB and an SMS
    // account (Twilio) for the one-time code, so it is not started; the
    // capture shows the sign-in screen and the dashboard screens.
    async start({ repo }) {
      const built = buildInDocker(repo, { sub: "frontend", image: "node:20", out: "dist" });
      return serveStatic(built, { fallback: "index.html" });
    },
    path: "/dashboard",
    async play(page) {
      // The admin area's sections (their numbers are written into the front end).
      for (const label of ["Loan Applications", "Loans", "Credit Risk"]) {
        await clickSlow(page, `text=${label} >> nth=0`, { pause: 1300 });
      }
    },
  },

  "Hockey-proj-JSP": {
    kind: "browser",
    // JSP pages on Tomcat 9 with MySQL 5.7 (the repo ships a 2007 MySQL
    // driver, which newer MySQL versions refuse). Both run in containers on
    // an internal Docker network without internet access; the players are
    // made-up sample names.
    async start({ name }) {
      const repo = join(CACHE, "repos", name);
      const init = join(scratch(name), "init");
      mkdirSync(init, { recursive: true });
      writeFileSync(join(init, "seed.sql"), HOCKEY_SEED);
      try {
        run("docker", ["network", "create", "--internal", "resume-capture-net"]);
      } catch {
        /* already there */
      }
      const stopDb = dockerRun(["--network", "resume-capture-net", "-e", "MYSQL_ROOT_PASSWORD=root", "-v", `${init}:/docker-entrypoint-initdb.d:ro`, "mysql:5.7"]);
      const db = stopDb.id;
      const stopTomcat = dockerRun(["--network", `container:${db}`, "-v", `${repo}:/usr/local/tomcat/webapps/ROOT:ro`, "tomcat:9-jdk8"]);
      const ip = run("docker", ["inspect", "-f", "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}", db]).trim();
      const url = `http://${ip}:8080`;
      // Wait for Tomcat, then for the database seed (the team page lists players).
      await waitForUrl(`${url}/Index.html`);
      for (let i = 0; i < 60; i++) {
        const html = await (await fetch(`${url}/View.jsp?Team=Red`)).text().catch(() => "");
        if (html.includes("Sample")) break;
        await new Promise((r) => setTimeout(r, 2000));
      }
      return { url, stop: () => (stopTomcat(), stopDb()) };
    },
    path: "/Index.html",
    async play(page) {
      await page.selectOption("#Team", "Blue");
      await wait(page, 600);
      // The page's "View Team" button sits outside its <form>, so browsers do
      // not submit it; open the address the form would send instead.
      await page.goto(`${new URL(page.url()).origin}/View.jsp?Team=Blue`);
      await wait(page, 1400);
      await clickSlow(page, "button[name='submit_Eli Example'] >> nth=0", { pause: 1800 });
    },
  },

  // -------------------------------------------------------------- desktop apps
  "Chat-Java": {
    kind: "window",
    pair: true, // two windows side by side, with a message dot between them
    // The server runs in the console; each client opens a Swing chat window
    // per conversation. Two made-up users (Alice and Bob) exchange messages
    // through the server, all inside one container without network access.
    capture: ({ repo, out, name }) =>
      captureWindows(name, repo, out, {
        script: `
          cp -r /src/Final2 /w && cd /w && javac -nowarn *.java 2>/dev/null
          java Server >/dev/null &
          sleep 1
          ( echo Bob; sleep 600 ) | java Client >/dev/null &
          sleep 2
          ( echo Alice; sleep 2; echo Bob; sleep 600 ) | java Client >/dev/null &
          sleep 6
          # Alice's window is titled "Bob" (who she talks to) and the other way round.
          A=$(xdotool search --name '^Bob$' | tail -1); B=$(xdotool search --name '^Alice$' | tail -1)
          xdotool windowmove $A 20 20; xdotool windowmove $B 560 20; sleep 1
          say() { xdotool mousemove $(( $1 + 160 )) 340 click 1; sleep 0.5; xdotool type --delay 60 "$2"; xdotool key Return; sleep 1.2; }
          say 20 "Hi Bob, is the report ready?"
          say 560 "Yes, sending it in five minutes."
          say 20 "Great, thanks!"
          shot Bob /shots/client-a.png
          shot Alice /shots/client-b.png
        `,
        windows: [
          { file: "client-a.png", title: "Alice: chat with Bob" },
          { file: "client-b.png", title: "Bob: chat with Alice" },
        ],
      }),
  },

  "JAVA-EDITOR-RUN": {
    kind: "window",
    // The editor still uses javax.xml.bind, so it runs on Java 8. A short
    // program is typed in to show the keyword highlighting.
    capture: ({ repo, out, name }) =>
      captureWindows(name, repo, out, {
        jdk: 8,
        script: `
          cp -r "/src/Java IDE" /w && cd /w && javac -nowarn -d . *.java 2>/dev/null
          java TabbedNotepad >/dev/null 2>&1 &
          sleep 6
          W=$(xdotool search --name '^Tabbed Notepad' | tail -1); xdotool windowmove $W 0 0; sleep 0.5
          xdotool mousemove 500 300 click 1; sleep 0.3
          for l in "public class Hello {" "    public static void main(String[] args) {" "        System.out.println(\\"Hello from my editor\\");" "    }" "}"; do
            xdotool type --delay 15 "$l"; xdotool key Return
          done
          sleep 0.5
          shot 'Tabbed Notepad.*' /shots/editor.png
        `,
        windows: [{ file: "editor.png", title: "Tabbed Notepad in Java" }],
      }),
  },

  "Admin-Patient-GUI": {
    kind: "window",
    // Two Swing apps (patient and admin) on a MySQL database. The capture
    // starts MySQL 8 in a container without network access, creates the
    // tables from the repo's db.txt and fills in made-up sample doctors; the
    // apps (built with Maven, Java 21) join that container's localhost.
    async capture({ repo, out, name }) {
      const init = join(scratch(name), "init");
      mkdirSync(init, { recursive: true });
      writeFileSync(join(init, "seed.sql"), ADMIN_PATIENT_SEED);
      // MySQL with the root password the apps have written in their code.
      const db = run("docker", ["run", "-d", "--rm", "--network", "none", "-e", "MYSQL_ROOT_PASSWORD=password",
        "-e", "MYSQL_DATABASE=test", "-v", `${init}:/docker-entrypoint-initdb.d:ro`, "mysql:8.0"]).trim();
      try {
        const image = dockerImage("resume-capture-java21", "java.Dockerfile", ["JDK=21"]);
        const m2 = join(CACHE, "m2");
        mkdirSync(m2, { recursive: true });
        console.log("  maven build ...");
        run("docker", ["run", "--rm", "--user", `${process.getuid()}:${process.getgid()}`, "-e", "HOME=/tmp", "-v", `${m2}:/tmp/.m2`,
          "-v", `${repo}:/src`, "-w", "/src", image, "bash", "-c",
          "for m in Admin Patient; do mvn -q -Dmaven.repo.local=/tmp/.m2 -f $m/pom.xml package dependency:copy-dependencies -DskipTests; done"]);
        // Wait until the seed has run.
        for (let i = 0; i < 90; i++) {
          try {
            run("docker", ["exec", db, "mysql", "-uroot", "-ppassword", "-h127.0.0.1", "-e", "select count(*) from test.doctor"]);
            break;
          } catch {
            await new Promise((r) => setTimeout(r, 2000));
          }
        }
        return await captureWindows(name, repo, out, {
          jdk: 21,
          docker: ["--network", `container:${db}`],
          script: `
            start() { ( cd /src/$1/target && java -cp "Patient-1.0-SNAPSHOT.jar:dependency/*" com.$2.Main >/dev/null 2>&1 & ); sleep 5; }
            login() { xdotool mousemove 717 330 click 1; xdotool type "$1"; xdotool mousemove 717 400 click 1; xdotool type "demo1234"
                      xdotool mousemove 717 470 click 1; sleep 2; }   # "Register" also signs in
            # Patient: register, "Choose Doctor", open the list of doctors.
            start Patient patient; login sam_patient
            xdotool mousemove 562 322 click 1; sleep 2
            xdotool mousemove 830 296 click 1; sleep 1
            shot 'Choose Doctor' /shots/patient.png
            pkill java; sleep 1
            # Admin: register, "Add Doctor", fill in the form.
            start Admin admin; login sam_admin
            xdotool mousemove 562 322 click 1; sleep 2
            W=$(xdotool search --name '^Add Doctor$' | tail -1); eval $(xdotool getwindowgeometry --shell $W)
            xdotool mousemove $((X + 225)) $((Y + 25)) click 1; xdotool type "Dr. Mia Placeholder"
            xdotool mousemove $((X + 225)) $((Y + 75)) click 1; xdotool type "000 0003"
            xdotool mousemove $((X + 225)) $((Y + 125)) click 1; xdotool type "Dermatology"; sleep 0.5
            shot 'Add Doctor' /shots/admin.png
          `,
          windows: [
            { file: "patient.png", title: "Patient app: Choose Doctor" },
            { file: "admin.png", title: "Admin app: Add Doctor" },
          ],
        });
      } finally {
        run("docker", ["rm", "-f", db]);
      }
    },
  },

  // ------------------------------------------------------------ console apps
  "Advanced-Account-Management-System": {
    kind: "terminal",
    // Builds Main.cpp with g++ (it was a Visual Studio project). The program
    // starts with two built-in test customers; their names are swapped for
    // sample names in the throwaway copy so no personal names are shown.
    capture: ({ repo, out, name }) =>
      captureTerminal(name, repo, out, {
        cols: 60,
        rows: 13, // fits the card height at nearly full size
        setup: `cd AccountManagementSystem/AccountManagementSystem
          sed -i 's/"Hassan"/"Alex"/; s/"Nauman"/"Ben"/; s/"DHA"/"Lakeside"/g' Main.cpp
          g++ -O2 -w -o /w/app Main.cpp && cd /w`,
        cmd: "./app",
        steps: [
          ["7. Exit", "1\n"],
          ["6. Exit", "1\n"],
          ["customer ID = ", "789\n"],
          ["customer name = ", "Carol\n"],
          ["customer address = ", "Riverside\n"],
          ["6. Exit", "5\n"],
          ["6. Exit", "6\n"],
          ["7. Exit", "7\n"],
        ],
      }),
  },

  "Comprehensive-C-MCQ-Platform-for-Educational-Assessment": {
    kind: "terminal",
    // A Windows console program: a small conio.h stand-in and a "CLS"
    // command (clear screen) let it build and run on Linux unchanged. The
    // student takes a short sample quiz (three general C questions written
    // for this capture in the program's question-file format); the repo's
    // result files are emptied first so no real names are shown.
    capture: ({ repo, out, name }) =>
      captureTerminal(name, repo, out, {
        cols: 72,
        rows: 13, // fits the card height at nearly full size
        setup: `mkdir -p shim && printf '#pragma once\\n#include <stdio.h>\\nstatic inline int getch(void){return getchar();}\\nstatic inline int getche(void){return getchar();}\\n' > shim/conio.h
          printf '#!/bin/sh\\nprintf "\\\\033[H\\\\033[2J"\\n' > /usr/local/bin/CLS && chmod +x /usr/local/bin/CLS
          for f in IT.txt SE.txt CS.txt IT_reportc.txt; do : > "$f"; done
          printf '%s\\n' 3 '' 'Which header declares printf?' stdio.h stdlib.h string.h math.h stdio.h '' 'What is sizeof(char) in C?' 0 1 2 4 1 '' 'Which keyword keeps a local value between calls?' auto static extern register static > quiz.txt
          g++ -O2 -w -I shim -o mcq main.cpp`,
        cmd: "./mcq",
        steps: [
          [">>", "2\n"],
          ["(y/n)", "y\n"],
          [">>", "IT\n"],
          ["Roll number>>", "demo-001\n"],
          ["full name>>", "Sample Student\n"],
          ["extension)>>", "quiz.txt\n"],
          ["Your answer>>", "stdio.h\n"],
          ["Your answer>>", "1\n"],
          ["Your answer>>", "static\n"],
        ],
      }),
  },

  "Employee-Management-System": {
    kind: "terminal",
    // C program on text files. The repo's employee file holds real personal
    // data, so the throwaway copy gets made-up sample employees first.
    // itoa() is a Windows-only function; a small stand-in is compiled in.
    capture: ({ repo, out, name }) =>
      captureTerminal(name, repo, out, {
        cols: 60,
        rows: 13, // fits the card height at nearly full size
        setup: `cd "Resource Files" && rm -f *.bak && : > Log.txt && : > StagedChanges.txt
          printf '%s\\n' 'ID = 101' 'Username = asample' 'Email = alex@example.com' 'Password = demo-only' 'First Name = Alex' 'Last Name = Sample' 'Department = SE' 'Salary = 52000.000000' 'Employed = true' 'ID = 102' 'Username = bexample' 'Email = ben@example.com' 'Password = demo-only' 'First Name = Ben' 'Last Name = Example' 'Department = QA' 'Salary = 48000.000000' 'Employed = true' > EmployeeList.txt
          cd /w && printf '#include <stdio.h>\\nstatic char *itoa(int v, char *b, int r){ sprintf(b, "%%d", v); return b; }\\n' > itoa.h
          gcc -O0 -w -include itoa.h -o ems task.c`,
        cmd: "./ems",
        steps: [
          ["4 Exit", "1\n"],
          ["Enter ID ", "103\n"],
          ["Enter username ", "csample\n"],
          ["Enter email ", "cara@example.com\n"],
          ["Enter password ", "demo-only\n"],
          ["Enter first name ", "Cara\n"],
          ["Enter last name ", "Sample\n"],
          ["Enter department ", "SE\n"],
          ["Enter salary ", "50000\n"],
          ["y/n? ", "y\n"],
          ["4 Exit", "4\n"],
        ],
      }),
  },

  // ------------------------------------------------------------------ android
  UnitConverter: {
    kind: "layout",
    // No Android emulator on the build machine, so the card shows a render
    // of the app's real layout file (res/layout/activity_main.xml): texts,
    // sizes, margins and constraints are read from the XML, like Android
    // Studio's layout preview (which also shows tools:text). Labelled
    // "Layout preview" on the site.
    async capture({ repo, out }) {
      const xml = readFileSync(join(repo, "app/src/main/res/layout/activity_main.xml"), "utf8");
      const appName = /name="app_name">([^<]*)</.exec(readFileSync(join(repo, "app/src/main/res/values/strings.xml"), "utf8"))[1];
      const colors = Object.fromEntries([...readFileSync(join(repo, "app/src/main/res/values/colors.xml"), "utf8").matchAll(/name="(\w+)">#FF(\w{6})</g)].map((m) => [m[1], `#${m[2]}`]));
      const html = renderConstraintLayout(xml, { appName, primary: colors.purple_500, primaryDark: colors.purple_700 });
      const browser = await chromium.launch();
      try {
        const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
        await page.setContent(html);
        const shot = await page.screenshot();
        return { layout: { src: "layout.webp", ...(await toWebp(shot, join(out, "layout.webp"), { width: 540, quality: 82 })) } };
      } finally {
        await browser.close();
      }
    },
  },

  // --------------------------------------------------------------------- games
  "Dots-Game": {
    kind: "game",
    serve: { static: "." },
    path: "/Index.html",
    phone: false, // the board has a fixed desktop size
    async play(page) {
      // Two players take turns; these moves close a few boxes.
      const h = (id) => `div.lineh[data-line-1="${id}"]`;
      const v = (id) => `div.linev[data-line-1="${id}"]`;
      const moves = [h(33), v(33), h(43), v(34), h(34), v(35), h(44), h(35), v(43), h(53)];
      for (const m of moves) await clickSlow(page, m, { pause: 380 });
      await wait(page, 600);
    },
  },

  // ------------------------------------------------------------------ guides
  "GitHub-Essentials-Guide": {
    kind: "pages",
    serve: { static: "." },
    path: "/index.html",
    viewport: { width: 1280, height: 800 },
    // Three views of the real guide page. Step 1 is left out on purpose: its
    // first screenshot lists other (private) repositories of the account.
    pages: ["Step 2", "Step 3", "Checking all previous"].map((heading) => async (page) => {
      await page.locator("h2", { hasText: heading }).first().evaluate((el) => window.scrollTo(0, el.offsetTop - 16));
    }),
  },

  // ------------------------------------------------------- data and research
  "made-project-ws2024": {
    kind: "figure",
    async capture({ repo, out }) {
      // The real result figure: the notebook's saved output of cell 2
      // (PM2.5 against respiratory disease per US state, with the fit line).
      const nb = JSON.parse(readFileSync(join(repo, "project/analysis_notebook.ipynb"), "utf8"));
      const png = Buffer.from(nb.cells[2].outputs.find((o) => o.data?.["image/png"]).data["image/png"], "base64");
      // The key number is printed by the notebook itself (cell 1).
      const printed = nb.cells[1].outputs.map((o) => [].concat(o.text ?? []).join("")).join("");
      const r = /State-Level Pearson Correlation: ([\d.]+)/.exec(printed)[1];
      const r2 = /State-Level R² Score: ([\d.]+)/.exec(printed)[1];
      return { figure: { src: "figure.webp", ...(await toWebp(png, join(out, "figure.webp"), { width: 900, quality: 82 })), value: `r = ${r}`, detail: `R² = ${r2}` } };
    },
  },
  "Medizintechnik-II-Final-Project": {
    kind: "slider",
    async capture({ repo, out }) {
      // Before/after from the report: the original cell image and the result
      // after illumination correction and thresholding at value 88.
      const dir = join(repo, "latex-template-ss24/images");
      const size = 720;
      const before = await toWebp(await sharp(join(dir, "cells.png")).resize(size, size).toBuffer(), join(out, "before.webp"), { quality: 80 });
      const after = await toWebp(await sharp(join(dir, "88_thresholded_corrected_illumination.png")).resize(size, size).toBuffer(), join(out, "after.webp"), { quality: 80 });
      return { slider: { before: { src: "before.webp", ...before }, after: { src: "after.webp", ...after } } };
    },
  },

  // ------------------------------------------------- games without a build
  "air-traffic-control": {
    kind: "stills",
    async capture({ repo, out }) {
      // Unity is not installed on the capture machine, so the game cannot be
      // built here. These are the real level maps from the repo's assets
      // (labelled on the site as game art, not as gameplay).
      const stills = [];
      for (const file of ["01_island_tower.png", "03_city_tower.png"]) {
        const src = file.replace(/\.png$/, ".webp");
        stills.push({ src, ...(await toWebp(join(repo, "Assets/Art/Maps", file), join(out, src), { width: 900, quality: 78 })) });
      }
      return { stills };
    },
  },

  // -------------------------------------------------------------- automation
  "google-app-script-sheet-data-dumping": {
    kind: "flow",
    async capture({ repo }) {
      // No screenshot: the script needs a private API token. The site draws a
      // small labelled illustration of what it does, using the real names
      // from the code (API, function, sheet, first columns).
      const code = readFileSync(join(repo, "appscript.js"), "utf8");
      const fn = /function\s+(\w+)\s*\(/.exec(code)[1];
      const sheet = /sheetName\s*=\s*["']([^"']+)["']/.exec(code)?.[1] ?? "Sheet1";
      const host = new URL(/https:\/\/[^"'\s]+/.exec(code)[0]).hostname;
      const headerBlock = /var headers = \[([\s\S]*?)\]/.exec(code.slice(code.indexOf("Define the headers")))[1];
      const columns = [...headerBlock.matchAll(/"([^"]+)"/g)].map((m) => m[1]).slice(0, 5);
      return { flow: { source: host, script: `${fn}()`, target: sheet, columns } };
    },
  },
};

export { clickSlow, typeSlow };

/** Tables from the repo's db.txt plus made-up sample doctors (no real people). */
const ADMIN_PATIENT_SEED = `USE test;
CREATE TABLE users (id INT AUTO_INCREMENT PRIMARY KEY, username VARCHAR(50) NOT NULL, password VARCHAR(255) NOT NULL, CONSTRAINT username UNIQUE (username));
CREATE TABLE doctor (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(255) NOT NULL, phone_number VARCHAR(20), background TEXT);
CREATE TABLE booking (id INT AUTO_INCREMENT PRIMARY KEY, doctor VARCHAR(255) NOT NULL, date DATE NOT NULL, patient VARCHAR(255) NOT NULL);
INSERT INTO doctor (name, phone_number, background) VALUES
  ('Dr. Clara Sample', '000 0000', 'General practice'),
  ('Dr. Jonas Example', '000 0001', 'Cardiology'),
  ('Dr. Ravi Demo', '000 0002', 'Paediatrics');
`;

/** Hockey league tables (columns as the JSP pages use them) and made-up players. */
const HOCKEY_SEED = `CREATE DATABASE dbhockeyleague;
USE dbhockeyleague;
CREATE TABLE teams (teamID INT PRIMARY KEY, teamName VARCHAR(20));
CREATE TABLE players (PlayerID INT AUTO_INCREMENT PRIMARY KEY, playerName VARCHAR(60), playerAddress VARCHAR(120), teamID INT, playerRole VARCHAR(20), playerActiveStatus VARCHAR(2));
INSERT INTO teams VALUES (1, 'red'), (2, 'blue');
INSERT INTO players (playerName, playerAddress, teamID, playerRole, playerActiveStatus) VALUES
  ('Alex Sample', 'Sample Street 1', 1, 'Attack', 'T'), ('Ben Example', 'Sample Street 2', 1, 'Defense', 'T'),
  ('Chris Demo', 'Sample Street 3', 1, 'Attack', 'T'), ('Dana Sample', 'Sample Street 4', 2, 'Defense', 'T'),
  ('Eli Example', 'Sample Street 5', 2, 'Attack', 'T'), ('Finn Demo', 'Sample Street 6', 2, 'Defense', 'F');
`;

/**
 * Renders a simple Android ConstraintLayout (views centred horizontally and
 * chained top to bottom, as in UnitConverter) as HTML at 1 dp = 1 CSS px,
 * under a Material "DarkActionBar" status bar and app bar.
 */
function renderConstraintLayout(xml, { appName, primary, primaryDark }) {
  const views = [...xml.matchAll(/<(TextView|EditText|Button)([\s\S]*?)\/>/g)].map(([, tag, attrs]) => {
    const a = (name) => new RegExp(`${name}="([^"]*)"`).exec(attrs)?.[1];
    return {
      tag,
      id: a("android:id")?.replace("@+id/", ""),
      text: a("android:text") ?? a("tools:text") ?? "",
      size: parseFloat(a("android:textSize") ?? (tag === "Button" ? "14sp" : "18sp")),
      bold: a("android:textStyle") === "bold",
      color: a("android:textColor"),
      marginTop: parseFloat(a("android:layout_marginTop") ?? "0"),
      below: a("app:layout_constraintTop_toBottomOf")?.replace("@+id/", ""),
      above: a("app:layout_constraintBottom_toTopOf")?.replace("@+id/", ""),
      minHeight: parseFloat(a("android:minHeight") ?? "0"),
    };
  });
  const byId = Object.fromEntries(views.map((v) => [v.id, v]));
  const height = (v) => (v.tag === "Button" ? 48 : v.tag === "EditText" ? Math.max(v.minHeight, 45) : Math.round(v.size * 1.33));
  // Top position of each view from its top constraint (and centring between two constraints).
  const top = (v) => {
    if (v.top !== undefined) return v.top;
    const start = v.below ? top(byId[v.below]) + height(byId[v.below]) : 0;
    if (v.above) {
      const end = top(byId[v.above]);
      v.top = start + (end - start - height(v)) / 2;
    } else v.top = start + v.marginTop;
    return v.top;
  };
  const items = views.map((v) => {
    const y = top(v);
    const font = `font-size:${v.size}px;font-weight:${v.bold ? 700 : 400};color:${v.color ?? "#212121"}`;
    if (v.tag === "Button")
      return `<div class="v" style="top:${y}px"><span class="btn">${v.text.toUpperCase()}</span></div>`;
    if (v.tag === "EditText") return `<div class="v" style="top:${y}px"><span class="edit"></span></div>`;
    return `<div class="v" style="top:${y}px;${font}">${v.text}</div>`;
  });
  return `<!doctype html><html><head><style>
    body{margin:0;width:360px;height:640px;font-family:Roboto,"Liberation Sans",Arial,sans-serif;background:#fff;overflow:hidden}
    .status{height:24px;background:${primaryDark}}
    .bar{height:56px;background:${primary};color:#fff;font-size:20px;font-weight:500;display:flex;align-items:center;padding-left:16px;box-shadow:0 2px 4px rgba(0,0,0,.25)}
    .content{position:relative;height:560px}
    .v{position:absolute;left:0;right:0;text-align:center;line-height:1.33;white-space:nowrap}
    .btn{display:inline-block;background:${primary};color:#fff;font-size:14px;font-weight:500;letter-spacing:.09em;padding:0 16px;line-height:36px;margin-top:6px;border-radius:4px;box-shadow:0 2px 2px rgba(0,0,0,.25)}
    .edit{display:inline-block;width:200px;height:44px;border-bottom:2px solid ${primary}}
  </style></head><body><div class="status"></div><div class="bar">${appName}</div><div class="content">${items.join("")}</div></body></html>`;
}
