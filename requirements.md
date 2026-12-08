# Wake-Up Question Website

## 1. Goal and Context
- **Brief description:** A minimalistic website that displays a random wake-up question from the GitHub repository on each visit.
- **Target audience:** Publicly accessible for all visitors of aufwachfrage.de
- **Environment:** Static website on classic web hosting (FTP upload), no backend infrastructure needed.

## 2. Features / Use Cases

### 2.1 Display Random Wake-Up Question
- **Description:** When loading the page, a random question is fetched from the GitHub repo and displayed.
- **Actors:** Website visitors
- **Inputs:** None (automatic retrieval)
- **Outputs:**
  - Wake-up question (large font)
  - Date of the question (small font)
- **Data source:** https://raw.githubusercontent.com/kosmonautica/Aufwachfrage/main/README.md
- **Data format:** Markdown table in README.md with columns: Date | Wake-Up Question | Thread on X/LinkedIn
- **Important:** Questions must be displayed in their exact original wording without any translation or modification
- **Error cases:**
  - GitHub not reachable: Display fallback message
  - Parsing error: Display user-friendly error message

### 2.2 Load New Question
- **Description:** Clicking a button loads a new random question (without page reload).
- **Actors:** Website visitors
- **Inputs:** Button click
- **Outputs:** New wake-up question with date
- **Rule:** No repetition of the same question immediately in succession.
- **Randomness:** Each button click must select a truly random question from the entire question catalog, ensuring diverse questions are shown.

### 2.3 History-Lane
- **Description:** A separate page that displays all wake-up questions that were published on a specific day (day + month) across all years.
- **Actors:** Website visitors
- **Access:** Link at the bottom of the index page with text "Welche Aufwachfragen gab es am heutigen Datum in den letzten Jahren?"
- **Inputs:**
  - Current date (automatic, client-side) - shown by default on page load
  - Custom date selection via two dropdown menus: Day (1-31) and Month (January-December)
  - Day dropdown dynamically updates based on selected month (e.g., February shows max 28 days)
  - Button "Aktualisieren" to load questions for selected date
  - Button "Heute" to reset to today's date (always visible)
  - Navigation links "Früher" and "Später" to navigate day-by-day backward/forward with automatic refresh
- **Outputs:**
  - Page heading: "Aufwachfragen des heutigen Tages aus den letzten Jahren"
  - Date selection controls (date picker + buttons + navigation links)
  - Date picker field automatically updates to show currently displayed date
  - Questions shown as cards (one rounded box per question: date label + question text)
  - Questions filtered by selected day/month (e.g., all questions from January 7th across all years)
  - Sorted in descending order (newest first)
  - Empty state message when no questions exist for selected date: "Für dieses Datum sind keine Aufwachfragen vorhanden."
- **Validation:**
  - Day dropdown only shows valid days for the selected month
  - Invalid date combinations are automatically prevented (e.g., 31st not available in February)
  - Both day and month must be selected before loading
  - User receives error message if either field is empty when "Aktualisieren" is clicked
  - Year is not required as only day and month are relevant for filtering
  - Selected day is preserved when changing month if it's valid for the new month (e.g., 15th remains when switching from Jan to Feb)
- **Navigation behavior:**
  - "Früher" decrements the displayed date by one day
  - "Später" increments the displayed date by one day
  - Navigation works across month and year boundaries
  - Questions automatically load after navigation
  - Date picker field updates to reflect new date
- **Data source:** Same GitHub Raw API as main page
- **Navigation:** Link back to index page
- **Version display:** Version number in bottom right corner (same as index page)
- **Important:** Questions must be displayed in their exact original wording without any translation or modification

### 2.4 Entdecken – six views of all questions
- **Description:** A sub-site in the folder `entdecken/` with six alternative ways to browse all wake-up questions. All views load the questions live from the same GitHub source.
- **Overview page** (`entdecken/index.html`):
  - Header link "← Zurück zur Aufwachfrage" to https://www.aufwachfrage.de
  - Title "Sechs Wege durch alle #Aufwachfragen", short intro with the live number of questions
  - Cards in this order: Fragen-Kosmos, Archiv der #Aufwachfrage, Fragen-Express, Gedanken-Netz, Gedankenblasen, History Lane
  - Footer: "Autor: Udo Wiegärtner · Quelle: www.aufwachfrage.de"
- **Views:**
  - `kosmos.html` – Fragen-Kosmos: spiral galaxy, one star per question (oldest inside); zoom, search, filter by category and year; the large counter top left and the description below it adapt to active filters (number of matching questions, naming search term, category and year); the question dialog offers "← Vorherige Frage" and "Nächste Frage danach →"
  - `archiv.html` – Archiv der #Aufwachfrage: chronological table with year/month separators, category tags, thread links, calendar heatmap, search and category filter; the "Zufall" button jumps to a random question and keeps that row highlighted until the next pick
  - `express.html` – Fragen-Express: horizontally moving lanes per year or per topic; lanes can be dragged with the mouse; a vertical line marks where a lane starts over
  - `netz.html` – Gedanken-Netz: graph of related questions grouped into "Gedankenwelten"; clicking a question opens a focus view of its related questions; the cards in the focus view float noticeably but calmly back and forth (text stays readable); switching to a related question highlights the questions not shown before with a yellow frame (no text label)
  - `gedankenblasen.html` – Gedankenblasen: questions rise as bubbles; filter by category
  - `historylane.html` – History Lane: all questions published on one day (day + month) across all years, newest first, styled like the archive; day/month selection, "Heute", day-by-day browsing (buttons and arrow keys), date kept in the address (`#TT-MM`); no search and no categories. The original History-Lane page in the root folder stays unchanged for the main page
- **Common elements (all views):**
  - Page headings and page titles write the name literally as "#Aufwachfrage" / "#Aufwachfragen" (proper name with hashtag)
  - Navigation bar at the top: "← Alle Ansichten" (to the overview page) and "Zur aufwachfrage.de" (to https://www.aufwachfrage.de), identical on all views; it stays visible while scrolling
  - The same 20 categories (plus "Querbeet" for uncategorised questions), assigned automatically via a concept database (`konzepte.js`, `kategorien.js`) without any AI service
  - Fuzzy search with synonyms and typo tolerance; all additionally searched terms are listed ("auch gesucht: …"), collapsed behind "+N" on small screens
  - Whenever a search or filter is active (all views except History Lane), a clearly visible button resets it ("Suche löschen" / "Kategorie-Filter aufheben" / "Filter aufheben")
  - On small screens the category bar is collapsed into a single "Kategorien ▾" button (plus the active category); it opens on tap and closes again after choosing a category
  - Mobile and desktop are equally supported
- **Important:** Questions are displayed in their original wording

## 3. Technical Requirements

### Languages
- HTML5
- CSS3
- Vanilla JavaScript (ES6+)

### Frameworks / Libraries
- None. Purely static without external dependencies.

### Architecture
- Main page files:
  - `index.html` (main page structure)
  - `style.css` (shared design for all pages)
  - `script.js` (main page logic)
- History-Lane page files:
  - `historylane.html` (history-lane page structure)
  - `historylane.js` (history-lane page logic)
- Testing:
  - `test.html` (unit tests for all functionality)
- Entdecken views (`entdecken/`):
  - `index.html` (overview), `kosmos.html`, `archiv.html`, `express.html`, `netz.html`, `gedankenblasen.html`, `historylane.html`
  - `gemeinsam.css` (navigation bar and reset button shared by all views)
  - `daten.js` (loading and parsing), `konzepte.js` (concept database), `kategorien.js` (categories and search), `netz-analyse.js` (similarity graph for `netz.html`)
- Shared styling via `style.css` for consistent design

### Interfaces
- GitHub Raw Content API: `https://raw.githubusercontent.com/kosmonautica/Aufwachfrage/main/README.md`
- Parsing: Split Markdown table line by line, pipe character as column separator
- HTML line breaks in questions (`<br>`, `<br/>`, `<br />`, case-insensitive) are converted to an empty line and displayed as such (main page and History-Lane), never as literal text
- Thread link (third column, Markdown link like `[LinkedIn](url)`, `[Twitter](url)` or `[Twitter URL](url)`): shown on both pages in its own line below the question, small font, link text "LinkedIn" (linkedin.com / lnkd.in) or "Twitter" (all others), opens in a new tab. Only http(s) URLs are accepted; the typo "hhttps://" is repaired. No link shown if the column is empty or invalid

### Deployment
- FTP upload to web hosting, including the complete folder `entdecken/`
- No build steps required

### Versioning
- Version number must be displayed on the website (bottom right, small font)
- Version follows semantic versioning (e.g., v1.0.0, v1.1.0, v2.0.0)
- Version number is stored in both `script.js` and `historylane.js` as a constant
- Version must be manually incremented with each commit that changes functionality or fixes bugs
- **Both files must have the same version number**
- Version increment guidelines:
  - **Patch** (v1.0.X): Bug fixes, minor text changes
  - **Minor** (v1.X.0): New features, design changes
  - **Major** (vX.0.0): Breaking changes, major redesigns

## 4. Non-Functional Requirements

### Performance
- Fast initial page load (HTML/CSS immediately visible)
- Question is loaded asynchronously

### Security
- No sensitive data
- No user input

### Browser Compatibility
- Modern browsers (Chrome, Firefox, Safari, Edge)

### Responsive Design
- Mobile-optimized
- Flexible layout for different screen sizes

## 5. Design Specification

### Color Scheme (both pages)
Light theme based on www.aufwachfrage.de:
- Header band: dark gray (#2d2d2d / #262626) with white title and light subtitle
- Page background: light gray (#f2f2f2)
- Cards/panels: white (#ffffff), rounded corners, subtle shadow, dark left accent border on question cards
- Text: dark gray (#222222 / #333333); secondary text #555555–#666666
- Date: small pill-shaped label (gray on light gray)
- Primary button: dark (#2d2d2d) with white text, rounded corners

### Layout - Main Page
1. **Header band** (top, full width, dark): back link "← Zurück zur www.aufwachfrage.de" (same as History-Lane), title "Zufällige Aufwachfrage des Tages" (no subtitle)
2. **Question card** (white rounded box): date label (DD.MM.YYYY) above the wake-up question (large font), thread link ("LinkedIn"/"Twitter", small font) in a new line below
3. **Attribution** (below card): "Autor: Udo Wiegärtner | Quelle: www.aufwachfrage.de"
4. **Button:** "Nächste Frage aus dem Archiv der Aufwachfrage."
5. **History-Lane link** (bottom): "Welche Aufwachfragen gab es am heutigen Datum in den letzten Jahren?"
6. **Version number** (bottom right, very small font, e.g., "v1.0.0")

### Layout - History-Lane Page
1. **Header band** (top, full width, dark): back link, title "History Lane", page heading "Aufwachfragen des heutigen Tages aus den letzten Jahren"
2. **Date selection controls** (centered, below heading):
   - Label: "Datum auswählen:"
   - Date input row (horizontal layout on desktop, vertical on mobile):
     - Day dropdown: Shows days 1-31 (or fewer depending on selected month), dynamically updates based on month
     - Month dropdown: Shows all 12 months (Januar-Dezember) with German month names
     - Auto-updates dropdowns to show currently displayed date
     - Button: "Aktualisieren" (positioned right of dropdown fields)
     - Button: "Heute" (positioned right of Aktualisieren button, always visible)
   - Navigation links: "← Früher" and "Später →" (styled as links, positioned below date input row)
   - Styling: Minimalistic, centered, consistent spacing, compact layout
   - Both dropdowns must be selected to load questions (validation prevents incomplete selections)
   - Placed in a white rounded panel
3. **Question cards** (stacked vertically):
   - One white box with rounded corners per question
   - Date (DD.MM.YYYY format) as a small pill-shaped label above the question
   - Question text below, larger font, line breaks preserved
   - Thread link ("LinkedIn"/"Twitter", small font) in a new line below the question
   - Cards sorted by date descending (newest first)
   - Empty state: If no questions found, display message "Für dieses Datum sind keine Aufwachfragen vorhanden."
4. **Back link** (in header band): Link to return to www.aufwachfrage.de
5. **Version number** (bottom right corner, very small font)

### Links
- All occurrences of "www.aufwachfrage.de" must be clickable links
- External links should open https://www.aufwachfrage.de in a new tab
- Links must be clearly recognizable as links (underlined)
- History-Lane link on main page should navigate to `historylane.html`
- Back link on History-Lane page should navigate to `index.html`

### Typography
- Minimalistic, easily readable
- Sans-serif font

## 6. Quality Rules

### Code Style
- Clean, readable HTML/CSS/JS
- Comments for important logic sections (e.g., parsing the Markdown table)

### Tests
- **Unit Tests**: `test.html` with comprehensive automated tests
  - Markdown parsing tests
  - Date filtering and sorting tests (History-Lane)
  - Custom date selection and filtering
  - Reset to current date functionality
  - Day-by-day navigation (forward/backward)
  - Navigation across month and year boundaries
  - Date format conversion (DD.MM and YYYY-MM-DD)
  - Empty state handling (no questions for selected date)
  - Exact wording preservation tests
  - Edge case handling (leap years, empty results)
  - All tests must pass before deployment
- **Manual Browser Tests**:
  - Main page: GitHub fetch works, random selection, no immediate repetition
  - History-Lane:
    - Default behavior: Shows current date questions on load with dropdowns set to today
    - Day dropdown displays days 1-31 (or fewer for selected month)
    - Month dropdown displays all 12 German month names
    - Dropdowns auto-update when navigating or resetting to reflect current date
    - Day dropdown preserves selection when month changes if valid (e.g., 15 remains valid in all months)
    - Day dropdown resets when invalid for new month (e.g., 31st unavailable in February)
    - Both day and month must be selected to load questions
    - Error message shown if user clicks "Aktualisieren" without selecting both day and month
    - Custom date filtering works correctly with dropdown selections
    - "Aktualisieren" button loads questions for selected date
    - "Heute" button is always visible and resets to current date
    - "Früher" link navigates backward one day with automatic refresh
    - "Später" link navigates forward one day with automatic refresh
    - Navigation works across month boundaries (e.g., 31.01 → 01.02)
    - Empty state message displays when no questions found
    - Descending sort maintained for all date selections
    - Navigation back to index page works
  - Responsive design on mobile viewport (including navigation links)
  - Error handling (network failures)
  - Entdecken views (desktop and mobile):
    - Every view loads without console errors and shows all questions
    - Navigation bar links lead to the overview page and to www.aufwachfrage.de
    - Search and category filter work; the reset button appears and restores all questions
    - "auch gesucht" lists all additional terms

### Documentation
- README.md with deployment instructions (FTP upload)

## 7. Open Questions

*All clarified.*
