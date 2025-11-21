// Backend API helpers (Flask JSON)

async function apiGetQuestions(){
    const res = await fetch("/api/questions");
    if(!res.ok) throw new Error("Failed to load questions");
    return res.json();
  }
  
  async function apiSaveQuestion(obj){
    const res = await fetch("/api/questions", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(obj)
    });
    if(!res.ok) throw new Error("Failed to save question");
  }
  
  async function apiDeleteQuestion(index){
    const res = await fetch(`/api/questions/${index}`, { method: "DELETE" });
    if(!res.ok) throw new Error("Failed to delete question");
  }
  
  async function apiDeleteAllQuestions(){
    const res = await fetch("/api/questions", { method: "DELETE" });
    if(!res.ok) throw new Error("Failed to delete all questions");
  }
  
  async function apiReplaceAllQuestions(arr){
    const res = await fetch("/api/questions/bulk", {
      method: "PUT",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(arr)
    });
    if(!res.ok) throw new Error("Failed to replace questions");
  }
  
  async function apiGetScores(){
    const res = await fetch("/api/scores");
    if(!res.ok) throw new Error("Failed to load scores");
    return res.json();
  }
  
  async function apiSaveScore(entry){
    const res = await fetch("/api/scores", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(entry)
    });
    if(!res.ok) throw new Error("Failed to save score");
  }
  
  
  // loadQuestions is used by quiz.html
  async function loadQuestions(){
    try{
      const arr = await apiGetQuestions();
      if(!Array.isArray(arr) || !arr.length){
        return { error: "No questions found on server" };
      }
      return { questions: arr };
    }catch(err){
      return { error: err.message || String(err) };
    }
  }
  
  // small utilities
  function shuffleArray(a){
    for(let i=a.length-1;i>0;i--){
      const j = Math.floor(Math.random()*(i+1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  
  function escapeHtml(s){
    return String(s)
      .replace(/&/g,'&amp;')
      .replace(/</g,'&lt;')
      .replace(/>/g,'&gt;');
  }
  
  function openAdmin(){
    window.location = "/admin";
  }
  
  /* ------------------------------
     Quiz runtime (same behaviour)
     ------------------------------ */
  
  let workingSet = [];
  let currentIndex = 0;
  let score = 0;
  let timePerQuestion = 15;
  let timeLeft = 0;
  let timerId = null;
  let selectedIndex = null;
  let sessionName = 'Anonymous';
  
  function startQuizWithSet(qset, timePerQ=15, name='Anonymous'){
    workingSet = [...qset];
    timePerQuestion = parseInt(timePerQ, 10) || 15;
    sessionName = name || 'Anonymous';
    currentIndex = 0;
    score = 0;
    renderQuestion();
    startTimer();
  }
  
  function renderQuestion(){
    const total = workingSet.length;
    if(total === 0){
      alert('No questions to show. Ask admin to add questions.');
      window.location = "/admin";
      return;
    }
    if(currentIndex >= total){
      finishQuiz();
      return;
    }
  
    const item = workingSet[currentIndex];
    document.getElementById('curIdx').innerText = currentIndex + 1;
    document.getElementById('totalQ').innerText = total;
    document.getElementById('questionText').innerText = item.q;
  
    const box = document.getElementById('options');
    box.innerHTML = '';
    (item.a || []).forEach((txt, i) => {
      const d = document.createElement('div');
      d.className = 'option';
      d.innerText = txt;
      d.onclick = () => {
        selectedIndex = i;
        Array.from(box.children).forEach(ch => ch.classList.remove('selected'));
        d.classList.add('selected');
      };
      box.appendChild(d);
    });
  
    updateProgress();
    document.getElementById('feedback').innerText = '';
    selectedIndex = null;
  }
  
  function updateProgress(){
    const total = workingSet.length || 1;
    const percent = Math.round((currentIndex / total) * 100);
    document.getElementById('progressBar').style.width = percent + '%';
  }
  
  function startTimer(){
    clearTimer();
    timeLeft = timePerQuestion;
    document.getElementById('timeLeft').innerText = timeLeft;
    timerId = setInterval(() => {
      timeLeft--;
      document.getElementById('timeLeft').innerText = timeLeft;
      if(timeLeft <= 3){
        const t = document.getElementById('tick');
        if(t) t.play().catch(()=>{});
      }
      if(timeLeft <= 0){
        clearTimer();
        autoSubmit();
      }
    }, 1000);
  }
  
  function clearTimer(){
    if(timerId){
      clearInterval(timerId);
      timerId = null;
    }
  }
  
  function submitQ(){
    clearTimer();
    revealAnswer(false);
  }
  
  function autoSubmit(){
    revealAnswer(true);
  }
  
  function revealAnswer(isAuto){
    const item = workingSet[currentIndex];
    const correctIndex = item.correct;
    const optionElems = document.querySelectorAll('.option');
    optionElems.forEach((el, i) => {
      el.style.borderColor = 'transparent';
      if(i === correctIndex){
        el.style.background = 'linear-gradient(90deg,var(--correct),#66ffb3)';
      } else if(i === selectedIndex && i !== correctIndex){
        el.style.background = 'linear-gradient(90deg,var(--danger),#ff8a80)';
      } else {
        el.style.opacity = 0.95;
      }
    });
  
    if(selectedIndex === correctIndex){
      score++;
      document.getElementById('feedback').innerText = 'Correct! +1';
      const d = document.getElementById('ding'); if(d) d.play().catch(()=>{});
    } else {
      document.getElementById('feedback').innerText =
        isAuto ? "Time up — correct answer highlighted."
               : "Incorrect — correct answer highlighted.";
    }
  
    setTimeout(() => {
      currentIndex++;
      if(currentIndex < workingSet.length) {
        renderQuestion();
        startTimer();
      } else {
        finishQuiz();
      }
    }, 1100);
  }
  
  function skipQ(){
    clearTimer();
    currentIndex++;
    if(currentIndex < workingSet.length) {
      renderQuestion();
      startTimer();
    } else {
      finishQuiz();
    }
  }
  
  async function finishQuiz(){
    clearTimer();
    const total = workingSet.length;
    const entry = {
      name: sessionName,
      score,
      total,
      when: new Date().toISOString()
    };
  
    try{
      await apiSaveScore(entry);
    }catch(e){
      console.error("Failed to save score to server:", e);
    }
  
    localStorage.setItem('last_result', JSON.stringify(entry));
    window.location = "/result";
  }
  
  /* ------------------------------
     Leaderboard & Export helpers
     ------------------------------ */
  
  async function renderLeaderboardOnPage(){
    const container = document.getElementById('leaderboard');
    if(!container) return;
    container.innerHTML = 'Loading...';
    try{
      const scores = await apiGetScores();
      const list = (scores || []).slice()
        .sort((a,b) => (b.score/b.total) - (a.score/a.total));
  
      container.innerHTML = '';
      list.slice(0, 20).forEach((s,i) => {
        const div = document.createElement('div');
        div.className = 'leader-item small muted';
        div.innerHTML =
          `${i+1}. <b>${escapeHtml(s.name)}</b> — ${s.score}/${s.total} ` +
          `<span style="color:var(--muted)">(${new Date(s.when).toLocaleString()})</span>`;
        container.appendChild(div);
      });
      if(!list.length){
        container.innerHTML = '<div class="small muted">No scores yet.</div>';
      }
    }catch(e){
      container.innerHTML = '<div class="small muted">Failed to load leaderboard.</div>';
    }
  }
  
  async function exportQuestions(){
    try{
      const arr = await apiGetQuestions();
      const blob = new Blob([JSON.stringify(arr, null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'questions_export.json';
      a.click();
      URL.revokeObjectURL(url);
    }catch(e){
      alert("Export failed: " + e.message);
    }
  }
  
  async function exportScores(){
    try{
      const arr = await apiGetScores();
      const blob = new Blob([JSON.stringify(arr, null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'scores_export.json';
      a.click();
      URL.revokeObjectURL(url);
    }catch(e){
      alert("Export failed: " + e.message);
    }
  }
  