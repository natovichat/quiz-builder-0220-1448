/* ============================================
   DATA MODEL & STATE
   ============================================ */

let quizzes = [];
let currentQuiz = null;
let currentQuestionIndex = 0;
let userAnswers = [];
let currentScore = 0;
let questionIdCounter = 0;

/* ============================================
   INITIALIZATION
   ============================================ */

function initApp() {
    loadFromStorage();
    checkForSharedQuiz();
    renderQuizGallery();
    setupEventListeners();
    
    // Seed with sample data if empty
    if (quizzes.length === 0) {
        seedSampleQuizzes();
    }
}

function setupEventListeners() {
    // Navigation
    document.getElementById('nav-library').addEventListener('click', navigateToLibrary);
    document.getElementById('nav-create').addEventListener('click', navigateToCreate);
    
    // Create view
    document.getElementById('add-question-btn').addEventListener('click', addQuestion);
    document.getElementById('quiz-form').addEventListener('submit', saveQuiz);
    document.getElementById('cancel-create-btn').addEventListener('click', navigateToLibrary);
    
    // Take view
    document.getElementById('next-btn').addEventListener('click', nextQuestion);
    document.getElementById('prev-btn').addEventListener('click', previousQuestion);
    document.getElementById('submit-quiz-btn').addEventListener('click', submitQuiz);
    
    // Results view
    document.getElementById('retake-btn').addEventListener('click', retakeQuiz);
    document.getElementById('back-to-library-btn').addEventListener('click', navigateToLibrary);
    document.getElementById('share-btn').addEventListener('click', () => shareQuiz(currentQuiz.id));
    
    // Modal
    document.querySelector('.modal-close').addEventListener('click', closeModal);
    document.getElementById('copy-link-btn').addEventListener('click', copyShareLink);
    
    // Close modal on outside click
    document.getElementById('share-modal').addEventListener('click', (e) => {
        if (e.target.id === 'share-modal') closeModal();
    });
}

/* ============================================
   NAVIGATION
   ============================================ */

function showView(viewId) {
    // Hide all views
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });
    
    // Show selected view
    document.getElementById(viewId).classList.add('active');
    
    // Update nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Set active nav button
    const navMap = {
        'library-view': 'nav-library',
        'create-view': 'nav-create',
        'take-view': 'nav-take'
    };
    
    if (navMap[viewId]) {
        document.getElementById(navMap[viewId]).classList.add('active');
    }
}

function navigateToLibrary() {
    showView('library-view');
    renderQuizGallery();
}

function navigateToCreate() {
    showView('create-view');
    resetCreateForm();
    // Start with one question
    addQuestion();
}

function navigateToTakeQuiz(quizId) {
    currentQuiz = quizzes.find(q => q.id === quizId);
    if (!currentQuiz) {
        showToast('Quiz not found!', 'error');
        return;
    }
    
    currentQuestionIndex = 0;
    userAnswers = new Array(currentQuiz.questions.length).fill(null);
    currentScore = 0;
    
    showView('take-view');
    displayCurrentQuestion();
}

/* ============================================
   QUIZ LIBRARY
   ============================================ */

function renderQuizGallery() {
    const gallery = document.getElementById('quiz-gallery');
    gallery.innerHTML = '';
    
    if (quizzes.length === 0) {
        gallery.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📝</div>
                <p>No quizzes yet. Create your first quiz!</p>
                <button class="btn btn-primary" onclick="navigateToCreate()">➕ Create Quiz</button>
            </div>
        `;
        return;
    }
    
    quizzes.forEach((quiz, index) => {
        const card = document.createElement('div');
        card.className = 'quiz-card';
        card.style.animationDelay = `${index * 0.1}s`;
        card.innerHTML = `
            <h3>${escapeHtml(quiz.title)}</h3>
            ${quiz.description ? `<p class="subtitle">${escapeHtml(quiz.description)}</p>` : ''}
            <p class="subtitle">${quiz.questions.length} question${quiz.questions.length !== 1 ? 's' : ''}</p>
            <div class="form-actions" style="margin-top: 1rem;">
                <button class="btn btn-primary" onclick="navigateToTakeQuiz('${quiz.id}')">
                    📝 Take Quiz
                </button>
                <button class="btn btn-outline" onclick="shareQuiz('${quiz.id}')">
                    🔗 Share
                </button>
                <button class="btn btn-secondary" onclick="deleteQuiz('${quiz.id}')">
                    🗑️ Delete
                </button>
            </div>
        `;
        gallery.appendChild(card);
    });
}

/* ============================================
   QUIZ CREATION
   ============================================ */

function resetCreateForm() {
    document.getElementById('quiz-title').value = '';
    document.getElementById('quiz-description').value = '';
    document.getElementById('questions-container').innerHTML = '<h3>Questions</h3>';
    questionIdCounter = 0;
}

function addQuestion() {
    const questionId = `q${++questionIdCounter}`;
    const container = document.getElementById('questions-container');
    
    const questionCard = document.createElement('div');
    questionCard.className = 'question-card';
    questionCard.id = questionId;
    questionCard.innerHTML = `
        <div class="form-group">
            <label>Question ${questionIdCounter}</label>
            <input type="text" class="question-text" placeholder="Enter your question" required>
        </div>
        <div class="form-group">
            <label>Options</label>
            <div class="options-container">
                ${[1, 2, 3, 4].map(i => `
                    <div style="display: flex; gap: 0.5rem; margin-bottom: 0.5rem; align-items: center;">
                        <input type="radio" name="correct-${questionId}" value="${i-1}" ${i === 1 ? 'checked' : ''} required>
                        <input type="text" class="option-input" placeholder="Option ${i}" required style="flex: 1;">
                    </div>
                `).join('')}
            </div>
        </div>
        <button type="button" class="btn btn-secondary btn-small" onclick="removeQuestion('${questionId}')">
            ❌ Remove Question
        </button>
    `;
    
    container.appendChild(questionCard);
}

function removeQuestion(questionId) {
    const element = document.getElementById(questionId);
    if (element) {
        element.remove();
        renumberQuestions();
    }
}

function renumberQuestions() {
    const questions = document.querySelectorAll('.question-card');
    questions.forEach((card, index) => {
        const label = card.querySelector('label');
        if (label) label.textContent = `Question ${index + 1}`;
    });
    questionIdCounter = questions.length;
}

function saveQuiz(event) {
    event.preventDefault();
    
    const title = document.getElementById('quiz-title').value.trim();
    const description = document.getElementById('quiz-description').value.trim();
    
    if (title.length < 3) {
        showToast('Quiz title must be at least 3 characters', 'error');
        return;
    }
    
    const questionCards = document.querySelectorAll('.question-card');
    if (questionCards.length === 0) {
        showToast('Add at least one question', 'error');
        return;
    }
    
    const questions = [];
    let isValid = true;
    
    questionCards.forEach((card, index) => {
        const questionText = card.querySelector('.question-text').value.trim();
        const optionInputs = card.querySelectorAll('.option-input');
        const options = Array.from(optionInputs).map(input => input.value.trim());
        const correctAnswer = parseInt(card.querySelector('input[type="radio"]:checked').value);
        
        if (questionText.length < 5) {
            showToast(`Question ${index + 1} text is too short`, 'error');
            isValid = false;
            return;
        }
        
        if (options.some(opt => opt.length === 0)) {
            showToast(`Question ${index + 1}: All options must be filled`, 'error');
            isValid = false;
            return;
        }
        
        questions.push({
            id: `q${Date.now()}-${index}`,
            text: questionText,
            options: options,
            correctAnswer: correctAnswer
        });
    });
    
    if (!isValid) return;
    
    const quiz = {
        id: `quiz-${Date.now()}`,
        title: title,
        description: description,
        questions: questions,
        createdAt: Date.now()
    };
    
    quizzes.push(quiz);
    saveToStorage();
    showToast('Quiz saved successfully! 🎉', 'success');
    
    setTimeout(() => navigateToLibrary(), 1500);
}

/* ============================================
   QUIZ TAKING
   ============================================ */

function displayCurrentQuestion() {
    if (!currentQuiz || currentQuestionIndex >= currentQuiz.questions.length) return;
    
    const question = currentQuiz.questions[currentQuestionIndex];
    const total = currentQuiz.questions.length;
    
    // Update quiz metadata
    document.getElementById('quiz-meta').innerHTML = `
        <h3>${escapeHtml(currentQuiz.title)}</h3>
        ${currentQuiz.description ? `<p>${escapeHtml(currentQuiz.description)}</p>` : ''}
    `;
    
    // Update progress
    const progress = ((currentQuestionIndex + 1) / total) * 100;
    document.getElementById('progress-fill').style.width = `${progress}%`;
    document.getElementById('progress-fill').setAttribute('aria-valuenow', progress);
    document.getElementById('progress-text').textContent = `Question ${currentQuestionIndex + 1} of ${total}`;
    
    // Display question
    const container = document.getElementById('question-container');
    container.innerHTML = `
        <div class="question-text">${escapeHtml(question.text)}</div>
        <div class="options-list">
            ${question.options.map((option, index) => `
                <div class="option-item ${userAnswers[currentQuestionIndex] === index ? 'selected' : ''}" 
                     onclick="selectOption(${index})"
                     role="button"
                     tabindex="0"
                     aria-label="Option ${index + 1}: ${escapeHtml(option)}">
                    <strong>${String.fromCharCode(65 + index)}.</strong> ${escapeHtml(option)}
                </div>
            `).join('')}
        </div>
    `;
    
    // Update navigation buttons
    document.getElementById('prev-btn').disabled = currentQuestionIndex === 0;
    
    const isLastQuestion = currentQuestionIndex === total - 1;
    document.getElementById('next-btn').classList.toggle('hidden', isLastQuestion && userAnswers[currentQuestionIndex] !== null);
    document.getElementById('submit-quiz-btn').classList.toggle('hidden', !isLastQuestion || userAnswers[currentQuestionIndex] === null);
}

function selectOption(optionIndex) {
    if (userAnswers[currentQuestionIndex] !== null) return; // Already answered
    
    userAnswers[currentQuestionIndex] = optionIndex;
    
    const question = currentQuiz.questions[currentQuestionIndex];
    const options = document.querySelectorAll('.option-item');
    
    options.forEach((option, index) => {
        option.style.pointerEvents = 'none';
        
        if (index === question.correctAnswer) {
            option.classList.add('correct');
        } else if (index === optionIndex && index !== question.correctAnswer) {
            option.classList.add('incorrect');
        }
    });
    
    // Update score
    if (optionIndex === question.correctAnswer) {
        currentScore++;
    }
    
    // Show appropriate button
    const isLastQuestion = currentQuestionIndex === currentQuiz.questions.length - 1;
    if (isLastQuestion) {
        document.getElementById('submit-quiz-btn').classList.remove('hidden');
    } else {
        document.getElementById('next-btn').classList.remove('hidden');
    }
}

function nextQuestion() {
    if (userAnswers[currentQuestionIndex] === null) {
        showToast('Please select an answer', 'error');
        return;
    }
    
    currentQuestionIndex++;
    displayCurrentQuestion();
}

function previousQuestion() {
    if (currentQuestionIndex > 0) {
        currentQuestionIndex--;
        displayCurrentQuestion();
    }
}

function submitQuiz() {
    if (userAnswers.includes(null)) {
        showToast('Please answer all questions', 'error');
        return;
    }
    
    displayResults(currentScore, currentQuiz.questions.length);
    showView('results-view');
}

/* ============================================
   RESULTS DISPLAY
   ============================================ */

function displayResults(score, total) {
    const percentage = Math.round((score / total) * 100);
    
    // Animate score
    document.getElementById('score-percentage').textContent = `${percentage}%`;
    document.getElementById('score-text').textContent = `${score} out of ${total} correct`;
    
    // Color code based on performance
    const scoreCircle = document.getElementById('score-circle');
    if (percentage >= 80) {
        scoreCircle.style.background = 'linear-gradient(135deg, #10b981, #059669)';
    } else if (percentage >= 60) {
        scoreCircle.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
    } else {
        scoreCircle.style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';
    }
    
    // Display answers review
    const reviewContainer = document.getElementById('answers-review');
    reviewContainer.innerHTML = '<h3 style="margin-bottom: 1rem;">Review Your Answers</h3>';
    
    currentQuiz.questions.forEach((question, index) => {
        const userAnswer = userAnswers[index];
        const isCorrect = userAnswer === question.correctAnswer;
        
        const reviewCard = document.createElement('div');
        reviewCard.className = 'question-card';
        reviewCard.innerHTML = `
            <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem;">
                <span style="font-size: 1.5rem;">${isCorrect ? '✅' : '❌'}</span>
                <strong>Question ${index + 1}:</strong>
            </div>
            <p style="margin-bottom: 0.5rem;">${escapeHtml(question.text)}</p>
            <p style="color: ${isCorrect ? 'var(--color-success)' : 'var(--color-danger)'};">
                Your answer: ${escapeHtml(question.options[userAnswer])}
            </p>
            ${!isCorrect ? `
                <p style="color: var(--color-success);">
                    Correct answer: ${escapeHtml(question.options[question.correctAnswer])}
                </p>
            ` : ''}
        `;
        reviewContainer.appendChild(reviewCard);
    });
}

function retakeQuiz() {
    currentQuestionIndex = 0;
    userAnswers = new Array(currentQuiz.questions.length).fill(null);
    currentScore = 0;
    showView('take-view');
    displayCurrentQuestion();
}

/* ============================================
   SHARE & EXPORT
   ============================================ */

function shareQuiz(quizId) {
    const quiz = quizzes.find(q => q.id === quizId);
    if (!quiz) return;
    
    const baseUrl = window.location.origin + window.location.pathname;
    const quizData = encodeURIComponent(JSON.stringify(quiz));
    const shareUrl = `${baseUrl}?quiz=${quizData}`;
    
    document.getElementById('share-link').value = shareUrl;
    document.getElementById('share-modal').classList.remove('hidden');
}

function copyShareLink() {
    const linkInput = document.getElementById('share-link');
    linkInput.select();
    
    navigator.clipboard.writeText(linkInput.value)
        .then(() => {
            showToast('Link copied to clipboard! 📋', 'success');
            closeModal();
        })
        .catch(() => {
            showToast('Failed to copy link', 'error');
        });
}

function closeModal() {
    document.getElementById('share-modal').classList.add('hidden');
}

function checkForSharedQuiz() {
    const urlParams = new URLSearchParams(window.location.search);
    const quizData = urlParams.get('quiz');
    
    if (quizData) {
        try {
            const quiz = JSON.parse(decodeURIComponent(quizData));
            // Add to quizzes if not already present
            if (!quizzes.find(q => q.id === quiz.id)) {
                quizzes.push(quiz);
                saveToStorage();
                showToast('Quiz imported successfully! 🎉', 'success');
            }
            // Auto-start the quiz
            setTimeout(() => navigateToTakeQuiz(quiz.id), 1000);
        } catch (error) {
            console.error('Failed to load shared quiz:', error);
            showToast('Invalid quiz link', 'error');
        }
    }
}

/* ============================================
   STORAGE
   ============================================ */

function saveToStorage() {
    try {
        localStorage.setItem('quizzes', JSON.stringify(quizzes));
    } catch (error) {
        console.error('Failed to save to localStorage:', error);
        showToast('Failed to save quizzes', 'error');
    }
}

function loadFromStorage() {
    try {
        const stored = localStorage.getItem('quizzes');
        if (stored) {
            quizzes = JSON.parse(stored);
        }
    } catch (error) {
        console.error('Failed to load from localStorage:', error);
        quizzes = [];
    }
}

function deleteQuiz(quizId) {
    if (!confirm('Are you sure you want to delete this quiz?')) {
        return;
    }
    
    quizzes = quizzes.filter(q => q.id !== quizId);
    saveToStorage();
    renderQuizGallery();
    showToast('Quiz deleted successfully', 'success');
}

/* ============================================
   UTILITY FUNCTIONS
   ============================================ */

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type}`;
    toast.classList.remove('hidden');
    
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function seedSampleQuizzes() {
    const sampleQuizzes = [
        {
            id: 'sample-js-basics',
            title: 'JavaScript Basics',
            description: 'Test your knowledge of fundamental JavaScript concepts',
            questions: [
                {
                    id: 'q1',
                    text: 'What is the correct way to declare a variable in JavaScript?',
                    options: ['variable x = 5', 'let x = 5', 'x := 5', 'var = x 5'],
                    correctAnswer: 1
                },
                {
                    id: 'q2',
                    text: 'Which method is used to add an element to the end of an array?',
                    options: ['append()', 'push()', 'add()', 'insert()'],
                    correctAnswer: 1
                },
                {
                    id: 'q3',
                    text: 'What does JSON stand for?',
                    options: ['JavaScript Object Notation', 'Java Standard Output Notation', 'JavaScript Online Network', 'Java Source Object Network'],
                    correctAnswer: 0
                }
            ],
            createdAt: Date.now() - 86400000
        },
        {
            id: 'sample-general',
            title: 'General Knowledge',
            description: 'A fun mix of trivia questions',
            questions: [
                {
                    id: 'q1',
                    text: 'What is the capital of France?',
                    options: ['London', 'Berlin', 'Paris', 'Madrid'],
                    correctAnswer: 2
                },
                {
                    id: 'q2',
                    text: 'How many continents are there?',
                    options: ['5', '6', '7', '8'],
                    correctAnswer: 2
                },
                {
                    id: 'q3',
                    text: 'What is the largest planet in our solar system?',
                    options: ['Mars', 'Jupiter', 'Saturn', 'Neptune'],
                    correctAnswer: 1
                },
                {
                    id: 'q4',
                    text: 'Who painted the Mona Lisa?',
                    options: ['Vincent van Gogh', 'Pablo Picasso', 'Leonardo da Vinci', 'Michelangelo'],
                    correctAnswer: 2
                }
            ],
            createdAt: Date.now() - 172800000
        }
    ];
    
    quizzes = sampleQuizzes;
    saveToStorage();
    renderQuizGallery();
}

/* ============================================
   EVENT LISTENERS
   ============================================ */

document.addEventListener('DOMContentLoaded', initApp);
