// Version
const VERSION = 'v1.6.0';

// GitHub data source
const GITHUB_URL = 'https://raw.githubusercontent.com/kosmonautica/Aufwachfrage/main/README.md';

// Store all questions and last displayed question
let allQuestions = [];
let lastQuestion = null;

// DOM elements
const questionElement = document.getElementById('question');
const dateElement = document.getElementById('date');
const threadElement = document.getElementById('thread');
const newQuestionBtn = document.getElementById('newQuestionBtn');
const versionElement = document.getElementById('version');

/**
 * Fetch and parse questions from GitHub
 */
async function fetchQuestions() {
    try {
        const response = await fetch(GITHUB_URL);

        if (!response.ok) {
            throw new Error('GitHub nicht erreichbar');
        }

        const text = await response.text();
        return parseMarkdownTable(text);
    } catch (error) {
        console.error('Fehler beim Laden der Fragen:', error);
        throw error;
    }
}

/**
 * Parse the thread link column (e.g. "[LinkedIn](https://...)" or "[Twitter URL](https://...)")
 * Returns { url, label } with label "LinkedIn" or "Twitter", or null if no valid link exists
 */
function parseThreadLink(column) {
    if (!column) {
        return null;
    }

    const match = column.match(/\[([^\]]*)\]\(\s*([^)\s]+)\s*\)/);
    if (!match) {
        return null;
    }

    // Repair a known typo in the source data ("hhttps://")
    const url = match[2].replace(/^h+ttp/i, 'http');

    // Only allow http(s) links
    if (!/^https?:\/\//i.test(url)) {
        return null;
    }

    const isLinkedIn = /linkedin|lnkd\.in/i.test(url) || /linkedin/i.test(match[1]);
    return { url, label: isLinkedIn ? 'LinkedIn' : 'Twitter' };
}

/**
 * Parse Markdown table from GitHub README
 * Expected format: | Datum | Aufwachfrage | Thread on X/LinkedIn |
 */
function parseMarkdownTable(markdown) {
    const questions = [];
    const lines = markdown.split('\n');

    // Find table rows (skip header and separator)
    let inTable = false;

    for (let line of lines) {
        // Check if line is a table row
        if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
            // Skip header row (contains "Datum" AND is a header, not a date like "01.01.2024")
            if ((line.includes('Datum') || line.includes('Date')) && !line.match(/\d{2}\.\d{2}\.\d{4}/)) {
                inTable = true;
                continue;
            }

            // Skip separator row (contains ---)
            if (line.includes('---')) {
                continue;
            }

            if (inTable) {
                // Split by pipe and clean up
                const columns = line.split('|')
                    .map(col => col.trim())
                    .filter(col => col !== '');

                // We need at least 2 columns: date and question
                if (columns.length >= 2) {
                    const date = columns[0];
                    // Convert HTML line breaks (<br>, <br/>, <br />) into an empty line
                    const question = columns[1].replace(/\s*<br\s*\/?>\s*/gi, '\n\n');

                    // Only add if both are not empty
                    if (date && question) {
                        // Optional third column: link to the discussion thread
                        const thread = parseThreadLink(columns[2]);
                        questions.push({ date, question, thread });
                    }
                }
            }
        }
    }

    return questions;
}

/**
 * Get a random question that is different from the last one
 */
function getRandomQuestion() {
    if (allQuestions.length === 0) {
        return null;
    }

    // If only one question, return it
    if (allQuestions.length === 1) {
        return allQuestions[0];
    }

    // Get random question different from last one
    let randomQuestion;
    do {
        const randomIndex = Math.floor(Math.random() * allQuestions.length);
        randomQuestion = allQuestions[randomIndex];
    } while (lastQuestion && randomQuestion.question === lastQuestion.question);

    return randomQuestion;
}

/**
 * Fill a container with the thread link ("LinkedIn" or "Twitter"), or leave it empty
 */
function renderThreadLink(container, thread) {
    container.textContent = '';
    if (!thread) {
        return;
    }

    const link = document.createElement('a');
    link.className = 'thread-link';
    link.href = thread.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = thread.label;
    container.appendChild(link);
}

/**
 * Display a question on the page
 */
function displayQuestion(questionData) {
    if (!questionData) {
        questionElement.textContent = 'Keine Fragen verfügbar';
        dateElement.textContent = '';
        threadElement.textContent = '';
        return;
    }

    questionElement.textContent = questionData.question;
    dateElement.textContent = questionData.date;
    renderThreadLink(threadElement, questionData.thread);
    lastQuestion = questionData;
}

/**
 * Show error message
 */
function showError(message) {
    questionElement.textContent = message || 'Ein Fehler ist aufgetreten. Bitte versuchen Sie es später erneut.';
    dateElement.textContent = '';
    threadElement.textContent = '';
}

/**
 * Load and display a new question
 */
async function loadNewQuestion() {
    try {
        // Show loading state
        questionElement.textContent = 'Laden...';
        dateElement.textContent = '';
        threadElement.textContent = '';

        // Fetch questions if not already loaded
        if (allQuestions.length === 0) {
            allQuestions = await fetchQuestions();
        }

        // Get and display random question
        const question = getRandomQuestion();
        displayQuestion(question);

    } catch (error) {
        showError('Fragen konnten nicht geladen werden. Bitte prüfen Sie Ihre Internetverbindung.');
    }
}

// Event listeners
newQuestionBtn.addEventListener('click', loadNewQuestion);

// Display version number
if (versionElement) {
    versionElement.textContent = VERSION;
}

// Load first question on page load
loadNewQuestion();
