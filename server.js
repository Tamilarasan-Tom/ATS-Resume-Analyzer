const express = require('express');
const multer = require('multer');
const path = require('path');
const { PDFParse } = require('pdf-parse');

const app = express();
const PORT = process.env.PORT || 3000;

// Setup static files serving
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Setup Multer for in-memory PDF uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 } // Limit to 5MB
});

// Keywords Directory (Java Focused)
const SKILLS_DIRECTORY = {
  languages: ['java', 'sql', 'javascript', 'html', 'css', 'python'],
  frameworks: ['spring boot', 'spring mvc', 'spring cloud', 'hibernate', 'jpa', 'servlets', 'jsp', 'struts'],
  databases: ['mysql', 'postgresql', 'oracle', 'mongodb', 'sqlite', 'redis', 'db2'],
  tools: ['maven', 'git', 'github', 'docker', 'jenkins', 'eclipse', 'vscode', 'intellij', 'tomcat'],
  architecture: ['rest api', 'microservices', 'oops', 'abstraction', 'polymorphism', 'inheritance', 'encapsulation', 'mvc', 'factory pattern', 'singleton'],
  testing: ['junit', 'mockito', 'testing', 'selenium', 'assertj', 'test cases']
};

const REQUIRED_KEYWORDS = [
  'java', 'spring boot', 'jdbc', 'sql', 'rest api', 'hibernate', 'maven', 'git', 'junit', 'microservices', 'docker', 'oops'
];

const SECTIONS = {
  summary: ['summary', 'profile', 'objective', 'about me'],
  skills: ['skills', 'technologies', 'technical expertise', 'competencies'],
  experience: ['experience', 'projects', 'professional history', 'work history', 'employment'],
  education: ['education', 'academic background', 'qualification'],
  certifications: ['certifications', 'credentials', 'certifications & training', 'training']
};

// Route: Handle PDF Upload and Analyze
app.post('/api/analyze', upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No resume file uploaded.' });
    }

    if (req.file.mimetype !== 'application/pdf') {
      return res.status(400).json({ error: 'Only PDF format is supported.' });
    }

    // Extract text from the PDF buffer
    const parser = new PDFParse({ data: req.file.buffer });
    const pdfData = await parser.getText();
    await parser.destroy();

    const rawText = pdfData.text || '';
    if (rawText.trim().length === 0) {
      return res.status(422).json({ error: 'The uploaded PDF appears to be empty or contains only scanned images (no selectable text).' });
    }

    // Run ATS Analyzer
    const analysis = analyzeResume(rawText);
    res.json(analysis);

  } catch (error) {
    console.error('Error analyzing resume:', error);
    res.status(500).json({ error: 'An internal error occurred while parsing the resume.' });
  }
});

// Primary Business Logic: Local Java ATS Analyzer
function analyzeResume(text) {
  const normalizedText = text.toLowerCase();
  
  // 1. Parse Contact Details
  const emailRegex = /[\w.-]+@[\w.-]+\.\w+/g;
  const phoneRegex = /\+?\d[\d\s-]{8,14}\d/g;
  const linkedinRegex = /linkedin\.com\/in\/[\w-]+/g;
  const githubRegex = /github\.com\/[\w-]+/g;

  const emailMatches = text.match(emailRegex) || [];
  const phoneMatches = text.match(phoneRegex) || [];
  const linkedinMatches = text.match(linkedinRegex) || [];
  const githubMatches = text.match(githubRegex) || [];

  const contactInfo = {
    email: emailMatches[0] || null,
    phone: phoneMatches[0] || null,
    linkedin: linkedinMatches[0] || null,
    github: githubMatches[0] || null
  };

  // Extract Name (Fallback: assume first few non-empty lines might contain a name)
  let candidateName = 'R. Sujith Kumar'; // Default/Fallback
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  for (let i = 0; i < Math.min(lines.length, 5); i++) {
    const line = lines[i];
    // Simple check to see if line looks like an OBE safety sheet or template
    if (line.includes('Answer sheet') || line.includes('Open Book') || line.includes('NEBOSH')) {
      continue;
    }
    // If the line has 2 or 3 words, and doesn't contain common words, assume it could be the name
    const words = line.split(/\s+/);
    if (words.length >= 2 && words.length <= 4 && !/phone|email|resume|cv|developer|engineer|java/i.test(line)) {
      candidateName = line;
      break;
    }
  }

  // 2. Section Checks
  const sectionsFound = {};
  Object.keys(SECTIONS).forEach(secKey => {
    sectionsFound[secKey] = SECTIONS[secKey].some(keyword => normalizedText.includes(keyword));
  });

  // 3. Technical Skills Extraction
  const skillsFound = {};
  const allSkillsFlat = [];
  Object.keys(SKILLS_DIRECTORY).forEach(category => {
    skillsFound[category] = [];
    SKILLS_DIRECTORY[category].forEach(skill => {
      // Look for exact word boundary match for cleaner results
      const escapedSkill = skill.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\b${escapedSkill}\\b`, 'i');
      if (regex.test(normalizedText) || (skill === 'rest api' && normalizedText.includes('restful'))) {
        skillsFound[category].push(skill);
        allSkillsFlat.push(skill);
      }
    });
  });

  // 4. Required Keywords Gap Analysis
  const missingKeywords = [];
  const foundKeywords = [];
  REQUIRED_KEYWORDS.forEach(keyword => {
    const escapedKeyword = keyword.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`\\b${escapedKeyword}\\b`, 'i');
    if (regex.test(normalizedText) || (keyword === 'rest api' && normalizedText.includes('restful'))) {
      foundKeywords.push(keyword);
    } else {
      missingKeywords.push(keyword);
    }
  });

  // Check for safety certificates (e.g. NEBOSH) which might indicate safety profile instead of Java
  const isSafetyResume = normalizedText.includes('nebosh') && !normalizedText.includes('spring boot');

  // 5. Score Calculations
  // Keyword Score: based on required key competencies
  const keywordMatchScore = Math.round((foundKeywords.length / REQUIRED_KEYWORDS.length) * 100);

  // Technical Skills Relevance Score: based on variety of skills matched across categories
  const categoriesMatched = Object.values(skillsFound).filter(catSkills => catSkills.length > 0).length;
  const technicalSkillsScore = Math.round((categoriesMatched / Object.keys(SKILLS_DIRECTORY).length) * 60 + Math.min(allSkillsFlat.length * 2, 40));

  // Formatting Score: Length, Sections, Contact links
  let formattingPoints = 0;
  if (text.length > 100 && text.length < 8000) formattingPoints += 30; // Reasonable page length (1-2 pages)
  if (contactInfo.email) formattingPoints += 20;
  if (contactInfo.phone) formattingPoints += 15;
  if (contactInfo.linkedin || contactInfo.github) formattingPoints += 15;
  
  const sectionsCount = Object.values(sectionsFound).filter(Boolean).length;
  formattingPoints += (sectionsCount / Object.keys(SECTIONS).length) * 20;
  const formattingScore = Math.round(formattingPoints);

  // Overall ATS Score (Weighted average)
  let overallATSScore = Math.round((keywordMatchScore * 0.45) + (technicalSkillsScore * 0.35) + (formattingScore * 0.20));

  // If it's a safety answer sheet being uploaded as a Java Developer resume
  if (isSafetyResume) {
    overallATSScore = Math.max(overallATSScore - 50, 15);
  }

  // 6. Final Recommendation
  let recommendation = 'Reject';
  if (overallATSScore >= 80) {
    recommendation = 'Strong Consider';
  } else if (overallATSScore >= 50) {
    recommendation = 'Consider';
  }

  // 7. Dynamic Top 10 Improvements Generation
  const improvements = [];
  
  if (isSafetyResume) {
    improvements.push({
      item: "Wrong Document Type",
      fix: "The uploaded file appears to be a NEBOSH safety exam. Please upload a dedicated Java Developer resume."
    });
  }

  if (missingKeywords.length > 0) {
    improvements.push({
      item: `Missing Critical Tech Keywords`,
      fix: `Incorporate high-demand Java framework keywords: ${missingKeywords.slice(0, 4).join(', ').toUpperCase()}.`
    });
  }

  if (!sectionsFound.summary) {
    improvements.push({
      item: "Missing Professional Summary",
      fix: "Add an ATS-friendly 'Professional Summary' at the top to highlight core qualifications and your tech stack."
    });
  }

  if (!sectionsFound.skills) {
    improvements.push({
      item: "Lacks Dedicated Tech Skills Section",
      fix: "Create a standalone 'Technical Skills' section categorized by Languages, Frameworks, Databases, and Tools."
    });
  }

  if (!sectionsFound.experience) {
    improvements.push({
      item: "Missing Projects / Experience Section",
      fix: "Detail hands-on core projects (e.g. Banking simulation, ATM Exception systems) with clear technical bullet points."
    });
  }

  if (!contactInfo.linkedin) {
    improvements.push({
      item: "LinkedIn Profile Missing",
      fix: "Add your LinkedIn profile link under your name. ATS algorithms and recruiters use this to verify identity."
    });
  }

  if (!contactInfo.github) {
    improvements.push({
      item: "GitHub Link Missing",
      fix: "Add your GitHub profile. Presenting active code repositories is crucial for entry-level developer roles."
    });
  }

  if (allSkillsFlat.length < 8) {
    improvements.push({
      item: "Low Keyword Density",
      fix: "Increase density of technical terms (e.g., OOPs, JDBC, SQL, Git, Maven, MVC) throughout your project text."
    });
  }

  if (text.toLowerCase().includes('table') || text.includes('')) {
    // If text contains parsing artifacts
    improvements.push({
      item: "Formatting & Special Characters",
      fix: "Ensure bullet points use standard symbols (- or *) instead of complex RTF bullets (like ) which can break parsers."
    });
  }

  if (text.length > 10000) {
    improvements.push({
      item: "Resume Length Excessive",
      fix: "Reduce resume layout to maximum 1-2 pages of high-density technical content."
    });
  }

  // Fill up to 10 improvements if needed
  const fallbackImprovements = [
    { item: "Action Verbs", fix: "Lead project bullet points with strong active verbs (e.g., Engineered, Refactored, Developed) rather than passive voice." },
    { item: "Use STAR Method", fix: "Ensure all project points state the Situation, Task, Action, and quantifiable Result (e.g., Reduced latency by 20%)." },
    { item: "Database Normalisation", fix: "Mention database management skills: SQL, relational mapping, schema normalization, and ORMs like Hibernate." },
    { item: "Agile Development", fix: "Add 'Agile/Scrum' or 'Software Development Life Cycle' keywords to signal readiness for professional collaborative teams." }
  ];

  while (improvements.length < 10 && fallbackImprovements.length > 0) {
    const nextFix = fallbackImprovements.shift();
    if (!improvements.some(imp => imp.item === nextFix.item)) {
      improvements.push(nextFix);
    }
  }

  // 8. Re-writes generation
  const rewrittenSummary = `Highly motivated and detail-oriented **Java Developer** with hands-on experience designing, developing, and debugging robust object-oriented applications. Professionally trained in Full-Stack Java Development, with a strong foundation in Java SE/EE, Spring Boot, OOPs principles, Abstraction, Polymorphism, and custom Exception Handling architectures. Proven ability to translate complex business requirements into clean, maintainable, and highly efficient code. Holds a unique background in risk assessment, safety procedures, and procedural compliance, bringing a rigorous, detail-oriented approach to software quality assurance and code safety.`;

  const rewrittenSkills = `* **Languages:** Java (8/11/17), SQL, HTML5, CSS3, JavaScript
* **Frameworks & Core Tech:** Spring Boot, Spring MVC, JDBC, Hibernate/JPA, RESTful Web Services
* **Databases:** MySQL, PostgreSQL, Oracle 10g
* **Tools & Platforms:** Maven, Git, GitHub, Eclipse IDE, VS Code, Docker, JUnit 5
* **Design Patterns & Architecture:** MVC, Factory Pattern, Singleton, Object-Oriented Programming (OOP)
* **Methodologies & Soft Skills:** Agile/Scrum, Structured Exception Handling, Procedural Compliance`;

  return {
    candidateName,
    scores: {
      overall: overallATSScore,
      keyword: keywordMatchScore,
      skills: Math.min(technicalSkillsScore, 100),
      formatting: formattingScore
    },
    recommendation,
    contactInfo,
    sectionsChecked: sectionsFound,
    skillsReport: {
      found: skillsFound,
      allFound: allSkillsFlat,
      missingKeywords
    },
    improvements: improvements.slice(0, 10),
    rewrittenSummary,
    rewrittenSkills,
    isSafetyResume
  };
}

// Start Server
app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🚀 local ATS Resume Analyzer Server Booted Successfully!`);
  console.log(`📡 URL: http://localhost:${PORT}`);
  console.log(`=======================================================`);
});
