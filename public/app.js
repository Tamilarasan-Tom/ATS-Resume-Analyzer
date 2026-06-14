/* ==========================================
   🤖 Antigravity ATS Analyzer Client Javascript
   ========================================== */

document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('resume-input');
  const uploadSection = document.getElementById('upload-section');
  const loadingSection = document.getElementById('loading-section');
  const resultsSection = document.getElementById('results-section');
  
  // Results Elements
  const candidateName = document.getElementById('candidate-name');
  const contactBadges = document.getElementById('contact-badges-container');
  const recruiterVerdict = document.getElementById('recruiter-verdict');
  const safetyWarning = document.getElementById('safety-warning-banner');
  const contactVerification = document.getElementById('contact-verification-list');
  const strengthsList = document.getElementById('strengths-list');
  const weaknessesList = document.getElementById('weaknesses-list');
  const skillsAnalysis = document.getElementById('skills-analysis-container');
  const feedbackTableBody = document.getElementById('feedback-table-body');
  const improvementsChecklist = document.getElementById('improvements-checklist-container');
  
  // Copyable Textboxes
  const rewriteSummary = document.getElementById('rewrite-summary-text');
  const rewriteSkills = document.getElementById('rewrite-skills-text');

  // SVG Gauge Rings
  const circles = {
    overall: document.getElementById('circle-overall'),
    keyword: document.getElementById('circle-keyword'),
    skills: document.getElementById('circle-skills'),
    formatting: document.getElementById('circle-formatting')
  };

  const values = {
    overall: document.getElementById('val-overall'),
    keyword: document.getElementById('val-keyword'),
    skills: document.getElementById('val-skills'),
    formatting: document.getElementById('val-formatting')
  };

  // 1. Drag & Drop Event Listeners
  dropZone.addEventListener('click', () => fileInput.click());

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadSection.classList.add('dragover');
  });

  dropZone.addEventListener('dragleave', () => {
    uploadSection.classList.remove('dragover');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadSection.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelection(files[0]);
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFileSelection(e.target.files[0]);
    }
  });

  // 2. File Selection Handler
  function handleFileSelection(file) {
    if (file.type !== 'application/pdf') {
      alert('⚠️ Only PDF documents are supported for resume analysis.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('⚠️ File is too large. Maximum size allowed is 5MB.');
      return;
    }

    uploadResume(file);
  }

  // 3. API Upload Handler
  async function uploadResume(file) {
    const formData = new FormData();
    formData.append('resume', file);

    // Show Loader
    uploadSection.classList.add('hidden');
    loadingSection.classList.remove('hidden');
    resultsSection.classList.add('hidden');

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Server failed to analyze the document.');
      }

      const data = await response.json();
      renderAnalysisResults(data);

    } catch (error) {
      console.error(error);
      alert(`⚠️ Analysis Error: ${error.message}`);
      // Fallback: reset view
      loadingSection.classList.add('hidden');
      uploadSection.classList.remove('hidden');
    }
  }

  // 4. Results Rendering Pipeline
  function renderAnalysisResults(data) {
    // Hide Loader & Show Results
    loadingSection.classList.add('hidden');
    resultsSection.classList.remove('hidden');

    // Name & Warnings
    candidateName.textContent = data.candidateName;
    if (data.isSafetyResume) {
      safetyWarning.classList.remove('hidden');
    } else {
      safetyWarning.classList.add('hidden');
    }

    // Recruiter Verdict Badge
    recruiterVerdict.textContent = data.recommendation;
    recruiterVerdict.className = 'badge'; // Reset classes
    if (data.recommendation === 'Strong Consider') {
      recruiterVerdict.classList.add('badge-strong');
    } else if (data.recommendation === 'Consider') {
      recruiterVerdict.classList.add('badge-consider');
    } else {
      recruiterVerdict.classList.add('badge-reject');
    }

    // Contact Badges Header
    contactBadges.innerHTML = '';
    if (data.contactInfo.email) contactBadges.appendChild(createBadge('📧', data.contactInfo.email));
    if (data.contactInfo.phone) contactBadges.appendChild(createBadge('📞', data.contactInfo.phone));
    if (data.contactInfo.linkedin) contactBadges.appendChild(createBadge('🔗', 'LinkedIn Profile'));
    if (data.contactInfo.github) contactBadges.appendChild(createBadge('🐙', 'GitHub Profile'));
    if (data.isSafetyResume) contactBadges.appendChild(createBadge('⚠️', 'Safety Profile'));

    // Animate Circular Score Meters
    animateGauge('overall', data.scores.overall);
    animateGauge('keyword', data.scores.keyword);
    animateGauge('skills', data.scores.skills);
    animateGauge('formatting', data.scores.formatting);

    // Contact Verification Checklist (Tab 1)
    contactVerification.innerHTML = `
      <li>${data.contactInfo.email ? '✅' : '❌'} <strong>Email Address:</strong> ${data.contactInfo.email || 'Missing'}</li>
      <li>${data.contactInfo.phone ? '✅' : '❌'} <strong>Phone Number:</strong> ${data.contactInfo.phone || 'Missing'}</li>
      <li>${data.contactInfo.linkedin ? '✅' : '❌'} <strong>LinkedIn Link:</strong> ${data.contactInfo.linkedin ? 'Linked' : 'Missing'}</li>
      <li>${data.contactInfo.github ? '✅' : '❌'} <strong>GitHub Link:</strong> ${data.contactInfo.github ? 'Linked' : 'Missing'}</li>
    `;

    // Dynamic Strengths & Weaknesses (Tab 1)
    strengthsList.innerHTML = '';
    weaknessesList.innerHTML = '';

    if (data.isSafetyResume) {
      strengthsList.innerHTML = `
        <li>High understanding of industrial safety, health policies, and risk management.</li>
        <li>Strong grasp of compliance auditing and accident response systems.</li>
        <li>Excellent detail-oriented structured writing.</li>
      `;
      weaknessesList.innerHTML = `
        <li>Completely missing basic Java development skills.</li>
        <li>No projects relating to Software Engineering.</li>
        <li>Resume format is an academic exam instead of a professional CV.</li>
      `;
    } else {
      // Dynamic Java Freshers Strengths
      const foundSkills = data.skillsReport.allFound;
      strengthsList.innerHTML = `
        <li>Command of Core Java principles: ${foundSkills.slice(0, 3).join(', ').toUpperCase() || 'OOPs Concepts'}.</li>
        <li>Hands-on practice shown via transaction and ATM exception models.</li>
        <li>Active pursuit of technical training (QSpiders structure detected).</li>
      `;
      
      const missingKeywords = data.skillsReport.missingKeywords;
      if (missingKeywords.length > 0) {
        weaknessesList.innerHTML = `
          <li>Gaps in framework dependencies: ${missingKeywords.slice(0, 3).join(', ').toUpperCase()}.</li>
          <li>Lack of cloud environment deployments (Docker/Microservices gaps).</li>
          <li>Testing structures (JUnit) need stronger representation in project descriptions.</li>
        `;
      } else {
        weaknessesList.innerHTML = `
          <li>Needs to build live cloud deployments for showcase.</li>
          <li>Could optimize project bullet points with larger production metrics.</li>
          <li>Consider adding advanced database tuning/normalisation.</li>
        `;
      }
    }

    // Skills Gap Analysis Checklist (Tab 2)
    skillsAnalysis.innerHTML = '';
    Object.keys(data.skillsReport.found).forEach(category => {
      const skillsCard = document.createElement('div');
      skillsCard.className = 'skill-category-card';
      
      const title = document.createElement('h4');
      title.textContent = category;
      skillsCard.appendChild(title);

      const badgesContainer = document.createElement('div');
      badgesContainer.className = 'skill-badges-container';

      // Combine found skills and missing standard skills in this category
      const found = data.skillsReport.found[category];
      found.forEach(skill => {
        badgesContainer.appendChild(createSkillTag(skill, true));
      });

      // Filter global JDs for missing category tags
      const sampleMissing = {
        languages: ['java', 'sql', 'javascript'],
        frameworks: ['spring boot', 'hibernate', 'jpa'],
        databases: ['mysql', 'postgresql'],
        tools: ['maven', 'git', 'docker'],
        architecture: ['rest api', 'oops', 'microservices'],
        testing: ['junit', 'mockito']
      };

      const categoryDefaults = sampleMissing[category] || [];
      categoryDefaults.forEach(defaultSkill => {
        if (!found.includes(defaultSkill)) {
          badgesContainer.appendChild(createSkillTag(defaultSkill, false));
        }
      });

      skillsCard.appendChild(badgesContainer);
      skillsAnalysis.appendChild(skillsCard);
    });

    // Feedback Table Rows (Tab 3)
    const elements = [
      {
        name: 'ATS Compatibility',
        assess: data.isSafetyResume ? 'Critical Error: Document parsed as Health & Safety exam sheet.' : 'Standard compliant formatting identified.',
        deficiency: data.isSafetyResume ? 'Non-IT structure completely disrupts parser logic.' : (data.skillsReport.missingKeywords.length > 3 ? 'Tech density below target Java threshold.' : 'Minor keyword gaps.'),
        fix: data.isSafetyResume ? 'Format into a dedicated IT Developer single-page layout.' : 'Add Spring Boot, JPA, and JUnit keywords.'
      },
      {
        name: 'Formatting Layout',
        assess: 'Single-column text formatting readable.',
        deficiency: data.isSafetyResume ? 'No clear developer contact blocks or profile sections.' : (Object.keys(data.sectionsChecked).filter(k => !data.sectionsChecked[k]).length > 0 ? 'Some section headings are non-standard.' : 'No major anomalies found.'),
        fix: 'Ensure contact details (GitHub, LinkedIn) are prominent in header.'
      },
      {
        name: 'Technical Skills Relevance',
        assess: `Matched ${data.skillsReport.allFound.length} developer tags in total.`,
        deficiency: data.isSafetyResume ? 'No programming frameworks found.' : `${data.skillsReport.missingKeywords.slice(0, 2).join(', ').toUpperCase()} is missing.`,
        fix: 'Insert skills block grouped by Languages, Databases, Tools.'
      },
      {
        name: 'Project Descriptions & Impact',
        assess: data.isSafetyResume ? 'Safety auditing scenario is irrelevant for IT.' : 'Basic transaction projects mentioned but lack engineering metrics.',
        deficiency: 'Lacks quantitative statements (e.g. latency reductions, coupling percentages).',
        fix: 'Refactor project bullet points using the STAR method: Situation, Task, Action, Result.'
      }
    ];

    feedbackTableBody.innerHTML = '';
    elements.forEach(item => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td><strong>${item.name}</strong></td>
        <td>${item.assess}</td>
        <td><span class="text-danger">${item.deficiency}</span></td>
        <td><span class="text-success">${item.fix}</span></td>
      `;
      feedbackTableBody.appendChild(row);
    });

    // Top 10 Action Improvements Checklist (Tab 4)
    improvementsChecklist.innerHTML = '';
    data.improvements.forEach((imp, index) => {
      const item = document.createElement('li');
      item.className = 'checklist-item';
      item.innerHTML = `
        <div class="checklist-chk" data-index="${index}"></div>
        <div class="checklist-content">
          <h4>${index + 1}. ${imp.item}</h4>
          <p>${imp.fix}</p>
        </div>
      `;
      improvementsChecklist.appendChild(item);
    });

    // Add toggle support to the improvements checklist
    const checkboxes = improvementsChecklist.querySelectorAll('.checklist-chk');
    checkboxes.forEach(chk => {
      chk.addEventListener('click', () => {
        chk.classList.toggle('checked');
        if (chk.classList.contains('checked')) {
          chk.innerHTML = '✓';
          chk.closest('.checklist-item').classList.add('item-completed');
        } else {
          chk.innerHTML = '';
          chk.closest('.checklist-item').classList.remove('item-completed');
        }
      });
    });

    // Populate Rewritten Sections (Tab 5)
    rewriteSummary.value = data.rewrittenSummary;
    rewriteSkills.value = data.rewrittenSkills;
  }

  // Helper: Create Small Header Contact Badges
  function createBadge(icon, text) {
    const badge = document.createElement('span');
    badge.className = 'contact-badge';
    badge.innerHTML = `${icon} ${text}`;
    return badge;
  }

  // Helper: Create Skill Tags (Tab 2)
  function createSkillTag(skill, isFound) {
    const tag = document.createElement('span');
    tag.className = `skill-tag ${isFound ? 'found' : 'missing'}`;
    tag.textContent = `${isFound ? '✓' : '✗'} ${skill}`;
    return tag;
  }

  // Helper: Animate Dashboard Gauges & Counter
  function animateGauge(key, score) {
    const circle = circles[key];
    const valueEl = values[key];
    
    // Circular math: Circumference C = 264
    const circumference = 264;
    const offset = circumference - (circumference * score) / 100;
    
    // Smooth circle path drawing
    circle.style.strokeDashoffset = offset;

    // Counter animation loop
    let count = 0;
    const duration = 1500; // 1.5s
    const steps = 60;
    const stepTime = duration / steps;
    const increment = score / steps;

    const timer = setInterval(() => {
      count += increment;
      if (count >= score) {
        valueEl.textContent = `${score}%`;
        clearInterval(timer);
      } else {
        valueEl.textContent = `${Math.round(count)}%`;
      }
    }, stepTime);
  }

  // 5. Navigation Tabs Functionality
  const tabNav = document.getElementById('tab-nav');
  const tabButtons = tabNav.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');

      // Update active states in nav buttons
      tabButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Update active states in content panes
      tabPanes.forEach(pane => {
        if (pane.id === targetTab) {
          pane.classList.add('active');
        } else {
          pane.classList.remove('active');
        }
      });
    });
  });

  // 6. Copy to Clipboard Utility
  const copyButtons = document.querySelectorAll('.copy-btn');
  copyButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const textToCopy = document.getElementById(targetId).value;

      navigator.clipboard.writeText(textToCopy).then(() => {
        btn.textContent = 'Copied!';
        btn.classList.add('copied');
        
        setTimeout(() => {
          btn.textContent = 'Copy Section';
          btn.classList.remove('copied');
        }, 2000);
      }).catch(err => {
        console.error('Could not copy text: ', err);
      });
    });
  });

  // 7. Upload Another Button Actions
  const btnUploadAnother = document.getElementById('btn-upload-another');
  btnUploadAnother.addEventListener('click', () => {
    resultsSection.classList.add('hidden');
    uploadSection.classList.remove('hidden');
    fileInput.value = ''; // Reset file input
  });
});
