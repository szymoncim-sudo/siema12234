document.addEventListener("DOMContentLoaded", () => {
  if (window.renderMathInElement) {
    renderMathInElement(document.body, {
      delimiters:[
        {left:"$$",right:"$$",display:true},
        {left:"$",right:"$",display:false}
      ],
      throwOnError:false
    });
  }

  const latin = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const polish = "ABCDEFGHIJKLMNOPQRSTUVWXYZĄĆĘŁŃÓŚŹŻ";

  function lettersOnly(text) {
    return text.normalize("NFC").replace(/[^\p{L}]/gu, "").toUpperCase();
  }

  function vigenere(text, key, alphabet, decrypt=false) {
    const cleanText = lettersOnly(text).split("").filter(letter=>alphabet.includes(letter)).join("");
    const cleanKey = lettersOnly(key).split("").filter(letter=>alphabet.includes(letter)).join("");
    if (!cleanKey) return {result:"",stream:"",steps:[],usedKey:""};
    const usedKey = cleanText.split("").map((_,i) => cleanKey[i % cleanKey.length]).join("");
    let result = "";
    const steps = [];
    for (let i=0;i<cleanText.length;i++) {
      const p = alphabet.indexOf(cleanText[i]);
      const k = alphabet.indexOf(usedKey[i]);
      if (p < 0 || k < 0) continue;
      const value = decrypt ? (p-k+alphabet.length)%alphabet.length : (p+k)%alphabet.length;
      result += alphabet[value];
      steps.push({p:cleanText[i],k:usedKey[i],c:alphabet[value],pn:p,kn:k,cn:value,decrypt});
    }
    return {result,stream:usedKey,steps,usedKey};
  }

  function populateTabula() {
    const plainSelect = document.getElementById("plainLetter");
    const keySelect = document.getElementById("keyLetter");
    plainSelect.innerHTML = latin.split("").map(x=>`<option>${x}</option>`).join("");
    keySelect.innerHTML = latin.split("").map(x=>`<option>${x}</option>`).join("");
    plainSelect.value = "W";
    keySelect.value = "K";
  }

  function buildTabula() {
    const matrix = document.getElementById("tabulaMatrix");
    const fragment = document.createDocumentFragment();
    fragment.appendChild(makeTabulaCell("", "header"));
    for (let c=0;c<26;c++) fragment.appendChild(makeTabulaCell(latin[c], "header"));
    for (let r=0;r<26;r++) {
      fragment.appendChild(makeTabulaCell(latin[r], "header"));
      for (let c=0;c<26;c++) {
        const cell = makeTabulaCell(latin[(c+r)%26], "tabula-cell");
        cell.dataset.row = latin[r];
        cell.dataset.col = latin[c];
        fragment.appendChild(cell);
      }
    }
    matrix.appendChild(fragment);
  }

  function makeTabulaCell(text, className) {
    const el=document.createElement("div");
    el.className="tabula-cell "+className;
    el.textContent=text;
    if (!className.includes("header")) el.setAttribute("role","gridcell");
    return el;
  }

  function updateTabula() {
    const plain=document.getElementById("plainLetter").value;
    const key=document.getElementById("keyLetter").value;
    const ci=latin.indexOf(plain);
    const ri=latin.indexOf(key);
    const result=latin[(ci+ri)%26];
    document.querySelectorAll(".tabula-cell").forEach(c=>c.classList.remove("row-hit","col-hit","intersect"));
    document.querySelectorAll(".tabula-cell").forEach(c=>{
      if (c.dataset.row===key) c.classList.add("row-hit");
      if (c.dataset.col===plain) c.classList.add("col-hit");
      if (c.dataset.row===key && c.dataset.col===plain) c.classList.add("intersect");
    });
    document.getElementById("tabulaResult").textContent=result;
    document.getElementById("tabulaFormula").textContent=`(${ci} + ${ri}) mod 26 = ${(ci+ri)%26} → ${result}`;
  }

  populateTabula();
  buildTabula();
  document.getElementById("plainLetter").addEventListener("change",updateTabula);
  document.getElementById("keyLetter").addEventListener("change",updateTabula);
  document.getElementById("tabulaMatrix").addEventListener("mouseover",e=>{
    const cell=e.target.closest(".tabula-cell");
    if (!cell || !cell.dataset.row) return;
    document.getElementById("plainLetter").value=cell.dataset.col;
    document.getElementById("keyLetter").value=cell.dataset.row;
    updateTabula();

    let motionIndex=0;
    let motionTimer=null;
    function renderMotionTape() {
      const key=(document.getElementById("motionKey").value||"KOD").toUpperCase().replace(/[^A-Z]/g,"")||"KOD";
      const tape=document.getElementById("motionTape");
      tape.innerHTML=key.split("").concat(key.split("").concat(key.split(""))).map((letter,index)=>{
        const active=index===motionIndex?" active":"";
        return `<div class="motion-letter${active}">${letter}<small>${index+1}</small></div>`;
      }).join("");
    }
    function stepMotion() {
      const key=(document.getElementById("motionKey").value||"KOD").toUpperCase().replace(/[^A-Z]/g,"");
      if(!key)return;
      motionIndex=(motionIndex+1)%key.length;
      renderMotionTape();
    }
    document.getElementById("motionKey").addEventListener("input",()=>{motionIndex=0;renderMotionTape()});
    document.getElementById("motionStep").addEventListener("click",stepMotion);
    document.getElementById("motionStart").addEventListener("click",e=>{
      if(motionTimer){clearInterval(motionTimer);motionTimer=null;e.target.textContent="Uruchom demonstrację";return}
      motionIndex=0;renderMotionTape();
      e.target.textContent="Zatrzymaj demonstrację";
      motionTimer=setInterval(()=>{
        stepMotion();
        if(motionIndex===0){clearInterval(motionTimer);motionTimer=null;e.target.textContent="Uruchom ponownie"}
      },650);
    });
    renderMotionTape();
  });
  updateTabula();

  const cipherAlphabet=document.getElementById("cipherAlphabet");
  const cipherKey=document.getElementById("cipherKey");
  const cipherText=document.getElementById("cipherText");
  const cipherResult=document.getElementById("cipherResult");
  const alignPreview=document.getElementById("alignPreview");

  function getAlphabet(){return cipherAlphabet.value==="polish"?polish:latin}

  function refreshAlignment() {
    const alphabet=getAlphabet();
    const clean=lettersOnly(cipherText.value).normalize("NFC");
    const key=lettersOnly(cipherKey.value).normalize("NFC");
    if (!clean||!key) {alignPreview.textContent="Wpisz tekst i klucz.";return}
    const used=clean.split("").map((_,i)=>key[i%key.length]).join("");
    alignPreview.textContent=`Tekst:  ${clean.split("").join(" ")}\nKlucz:  ${used.split("").join(" ")}`;
  }

  function runCipher(decrypt=false) {
    const alphabet=getAlphabet();
    const out=vigenere(cipherText.value,cipherKey.value,alphabet,decrypt);
    cipherResult.value=out.result;
    refreshAlignment();
    const table=document.getElementById("calculationTable");
    if (!out.steps.length) {table.textContent="Wprowadź klucz i tekst zawierający litery alfabetu.";return}
    table.innerHTML='<div class="calc-row"><b>Jawna</b><b>Klucz</b><b>Szyfr</b><b>Obliczenie</b></div>'+out.steps.map(s=>{
      const calc=decrypt?`(${s.pn} - ${s.kn} + ${alphabet.length}) mod ${alphabet.length} = ${s.cn}`:`(${s.pn} + ${s.kn}) mod ${alphabet.length} = ${s.cn}`;
      return `<div class="calc-row"><span>${s.p}</span><span>${s.k}</span><span>${s.c}</span><span>${calc}</span></div>`;
    }).join("");
  }

  cipherText.addEventListener("input",refreshAlignment);
  cipherKey.addEventListener("input",refreshAlignment);
  cipherAlphabet.addEventListener("change",refreshAlignment);
  document.getElementById("encryptBtn").addEventListener("click",()=>runCipher(false));
  document.getElementById("decryptBtn").addEventListener("click",()=>runCipher(true));
  document.getElementById("sampleBtn").addEventListener("click",()=>{cipherText.value="Spotkanie o szóstej przy murze";cipherKey.value="LATO";refreshAlignment();runCipher(false)});
  document.getElementById("clearCipherBtn").addEventListener("click",()=>{cipherText.value="";cipherKey.value="";cipherResult.value="";alignPreview.textContent="";document.getElementById("calculationTable").textContent=""});
  document.getElementById("copyResultBtn").addEventListener("click",async()=>{
    if (!cipherResult.value) return;
    try{await navigator.clipboard.writeText(cipherResult.value);document.getElementById("copyResultBtn").textContent="Skopiowano"}catch(e){cipherResult.select();document.execCommand("copy")}
  });
  refreshAlignment();

  function icAndFrequencies(text) {
    const polishToLatin={"Ą":"A","Ć":"C","Ę":"E","Ł":"L","Ń":"N","Ó":"O","Ś":"S","Ź":"Z","Ż":"Z"};
    const clean=lettersOnly(text).split("").map(letter=>polishToLatin[letter]||letter).join("");
    const counts={};let letters=0;
    for (const ch of clean) {counts[ch]=(counts[ch]||0)+1;letters++}
    let numerator=0;
    for (const ch in counts) numerator+=counts[ch]*(counts[ch]-1);
    const ic=letters>1?numerator/(letters*(letters-1)):0;
    return {ic,counts,letters};
  }

  function analyzeText() {
    const text=document.getElementById("analysisText").value;
    const clean=lettersOnly(text);
    const result=icAndFrequencies(clean);
    document.getElementById("icValue").textContent=result.letters?result.ic.toFixed(4):"?";
    let diagnosis="?";
    if (result.letters<20) diagnosis="Za mało danych";
    else if (result.ic>0.058) diagnosis="Tekst jawny lub szyfr Cezara";
    else if (result.ic>0.042) diagnosis="Prawdopodobnie krótki klucz Vigenère’a";
    else diagnosis="Losowy szyfr lub długi klucz";
    document.getElementById("icDiagnosis").textContent=diagnosis;

    const chart=document.getElementById("frequencyChart");
    const max=Math.max(1,...Object.values(result.counts));
    chart.innerHTML=latin.split("").map(ch=>{
      const value=result.counts[ch]||0;
      const height=Math.round((value/max)*145);
      return `<div class="frequency-bar" style="height:${height}px" title="${ch}: ${value}"><span>${ch}</span></div>`;
    }).join("");

    const kasiski=document.getElementById("kasiskiResult");
    const matches=[];
    for(let i=0;i<clean.length-3;i++){
      const tri=clean.slice(i,i+3);
      if(!/^[A-Z]{3}$/.test(tri)) continue;
      for(let j=i+3;j<clean.length-2;j++){
        if(clean.slice(j,j+3)===tri) matches.push({tri,pos:[i,j],dist:j-i});
      }
    }
    if(!matches.length){kasiski.innerHTML="<b>Test Kasiskiego</b><span>Brak powtarzających się trigramów.</span>";return}
    function gcd(a,b){while(b){[a,b]=[b,a%b]}return a}
    let candidate=matches[0].dist;
    matches.forEach(m=>candidate=gcd(candidate,m.dist));
    const sample=matches.slice(0,5).map(m=>`${m.tri}: ${m.dist}`).join("; ");
    kasiski.innerHTML=`<b>Test Kasiskiego</b><span>Odległości: ${sample}. NWD: ${candidate}. Kandydaci na długość klucza: ${candidate} i jego dzielniki.</span>`;
  }

  document.getElementById("analyzeBtn").addEventListener("click",analyzeText);
  document.getElementById("importResultBtn").addEventListener("click",()=>{document.getElementById("analysisText").value=cipherResult.value;analyzeText()});

  const columnLength=document.getElementById("columnKeyLength");
  const columnLengthValue=document.getElementById("columnKeyLengthValue");
  columnLength.addEventListener("input",()=>{columnLengthValue.value=columnLength.value;columnLengthValue.textContent=columnLength.value});

  function splitColumns() {
    const text=lettersOnly(document.getElementById("analysisText").value).replace(/[^A-Z]/g,"");
    const length=Number(columnLength.value);
    const workspace=document.getElementById("columnWorkspace");
    if(text.length<length){workspace.textContent="Potrzeba co najmniej tylu liter, ile wynosi długość analizowanego klucza.";return}
    const columns=Array.from({length},()=>[]);
    text.split("").forEach((letter,index)=>columns[index%length].push(letter));
    workspace.innerHTML=columns.map((column,index)=>{
      let matches=0;
      const counts={};
      column.forEach(letter=>{counts[letter]=(counts[letter]||0)+1});
      Object.values(counts).forEach(count=>{matches+=count*(count-1)});
      const ic=column.length>1?matches/(column.length*(column.length-1)):0;
      return `<article class="column-card"><header>Kolumna ${index+1}</header><p>${column.join("")}</p><div class="column-ic">IC: ${ic.toFixed(3)}</div></article>`;
    }).join("");
  }
  document.getElementById("columnAnalyzeBtn").addEventListener("click",splitColumns);
  document.getElementById("analysisText").addEventListener("input",()=>{
    if(document.getElementById("analysisText").value.length>15)splitColumns();
  });

  function updateComparison() {
    const text=(document.getElementById("comparisonText").value||"").toUpperCase().replace(/[^A-Z]/g,"");
    const key=(document.getElementById("comparisonKey").value||"KOD").toUpperCase().replace(/[^A-Z]/g,"")||"KOD";
    let caesar="",vigenere="";
    let letterIndex=0;
    for(const original of text){
      const plain=latin.indexOf(original);
      caesar+=latin[(plain+3)%26];
      const shift=latin.indexOf(key[letterIndex%key.length]);
      vigenere+=latin[(plain+shift)%26];
      letterIndex++;
    }
    document.getElementById("caesarOutput").textContent=caesar||"Brak liter";
    document.getElementById("vigenereOutput").textContent=vigenere||"Brak liter";
  }
  document.getElementById("comparisonText").addEventListener("input",updateComparison);
  document.getElementById("comparisonKey").addEventListener("input",updateComparison);
  updateComparison();

  const challenges={
    kadet:[
      {cipher:"WJDLV WRZDJ",plaintext:"ATAK NA DZIS",key:"KOD",theme:"Operacja w polu"},
      {cipher:"CQNOG CYLGA",plaintext:"DOK LAD MIKS",key:"LAS",theme:"Elementy lasu"}
    ],
    analityk:[
      {cipher:"ZKXJQ BMBQP",plaintext:"WYNIK JEST",key:"MATM",theme:"Właśnie to lubią matematycy"},
      {cipher:"QLHQR IRWGW",plaintext:"GORA CZY MORZE",key:"WODA",theme:"Miejsca naturalne"}
    ],
    mistrz:[
      {cipher:"HMVXW NQLXK",plaintext:"TWIERDZAC E",key:"CERES",theme:"Bohaterowie i planety"},
      {cipher:"KOGEW WCXLI",plaintext:"KRYPTOSYSTEM",key:"LABOR",theme:"Dziedzina tajnych przekazów"}
    ]
  };

  let gameLevel="kadet",gameChallenge=null,gameScore=100,brokenCount=0,usedHints=new Set();
  function normalizeGamePlain(text){return text.toUpperCase().replace(/[^A-ZĄĆĘŁŃÓŚŹŻ]/g,"")}
  function startChallenge(){
    const pool=challenges[gameLevel];
    gameChallenge=pool[Math.floor(Math.random()*pool.length)];
    const cipherPlain=lettersOnly(gameChallenge.plaintext);
    const cipherKey=lettersOnly(gameChallenge.key);
    let generated="";
    let letterIndex=0;
    for(const ch of lettersOnly(gameChallenge.plaintext)){
      const p=latin.indexOf(ch);
      const k=latin.indexOf(cipherKey[letterIndex%cipherKey.length]);
      generated+=p>=0&&k>=0?latin[(p+k)%26]:ch;
      letterIndex++;
    }
    let formatted="";
    letterIndex=0;
    for(const ch of gameChallenge.plaintext){
      if(/[A-Z]/.test(ch)){formatted+=generated[letterIndex];letterIndex++}else{formatted+=ch}
    }
    gameChallenge.cipher=formatted;
    usedHints.clear();
    document.getElementById("gameCipher").textContent=gameChallenge.cipher;
    const inputs=document.getElementById("keyInputs");
    inputs.innerHTML="";
    for(let i=0;i<gameChallenge.key.length;i++){
      const input=document.createElement("input");
      input.maxLength=1;
      input.setAttribute("aria-label",`Litera ${i+1} klucza`);
      input.addEventListener("input",()=>{input.value=lettersOnly(input.value).slice(-1);renderGame()});
      inputs.appendChild(input);
    }
    document.querySelectorAll(".hint-button").forEach(b=>b.disabled=false);
    document.getElementById("nextChallenge").classList.add("hidden");
    document.getElementById("gameMessage").textContent="";
    renderGame();
  }

  function renderGame(){
    if(!gameChallenge)return;
    const inputs=[...document.querySelectorAll("#keyInputs input")];
    const entered=inputs.map((x,i)=>({value:x.value.toUpperCase(),expected:gameChallenge.key[i]}));
    entered.forEach((x,i)=>{
      if(x.value===x.expected){inputs[i].classList.add("correct")}else{inputs[i].classList.remove("correct")}
    });
    let letterIndex=0;
    let decryptedHtml="";
    for(const ch of gameChallenge.cipher){
      if(!/[A-Z]/.test(ch)){decryptedHtml+=ch;continue}
      const keyIndex=letterIndex%inputs.length;
      const guess=entered[keyIndex]?.value||"";
      const cipherValue=latin.indexOf(ch);
      const guessValue=latin.indexOf(guess);
      const isCorrect=guess===entered[keyIndex]?.expected;
      const result=guessValue>=0&&cipherValue>=0?latin[(cipherValue-guessValue+26)%26]:ch;
      decryptedHtml+=isCorrect?`<span style="color:#39754F;font-weight:bold">${result}</span>`:`<span>${result}</span>`;
      letterIndex++;
    }
    document.getElementById("decodedText").innerHTML=decryptedHtml;
    if(entered.every(x=>x.value===x.expected)){
      document.getElementById("gameMessage").textContent="Zwycięstwo! Szyfr został złamany.";
      document.getElementById("nextChallenge").classList.remove("hidden");
      if(!usedHints.has("won")){brokenCount++;usedHints.add("won");document.getElementById("brokenCount").textContent=brokenCount;gameScore+=50}
      document.getElementById("gameScore").textContent=gameScore;
    }
  }

  document.querySelectorAll(".difficulty button").forEach(button=>{
    button.addEventListener("click",()=>{
      document.querySelectorAll(".difficulty button").forEach(b=>b.classList.remove("active"));
      button.classList.add("active");gameLevel=button.dataset.level;startChallenge();
    });
  });
  document.querySelectorAll(".hint-button").forEach(button=>{
    button.addEventListener("click",()=>{
      if(button.disabled||!gameChallenge)return;
      const type=button.dataset.hint;let cost=0,msg="";
      if(type==="theme"){cost=15;msg=`Podpowiedź tematyczna: ${gameChallenge.theme}`}
      if(type==="letter"){cost=20;const counts={};gameChallenge.cipher.replace(/[^A-Z]/g,"").split("").forEach(ch=>counts[ch]=(counts[ch]||0)+1);const letter=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];msg=`Najczęstsza litera szyfrogramu: ${letter[0]} (${letter[1]} wystąpień)`}
      if(type==="key"){cost=25;const free=[...document.querySelectorAll("#keyInputs input")].find(x=>!x.value);if(free){free.value=gameChallenge.key[[...document.querySelectorAll("#keyInputs input")].indexOf(free)];renderGame()}msg=free?`Odkryto jedną literę klucza`:"Wszystkie pola klucza są już wypełnione"}
      gameScore=Math.max(0,gameScore-cost);document.getElementById("gameScore").textContent=gameScore;
      document.getElementById("gameMessage").textContent=msg;button.disabled=true;
    });
  });
  document.getElementById("nextChallenge").addEventListener("click",startChallenge);
  startChallenge();

  const quiz=[
    {q:"Kto faktycznie połączył tablicę Trithemiusa z cyklicznym słowem kluczowym?",a:["Giovan Battista Bellaso","Blaise de Vigenère","Charles Babbage","Johannes Trithemius"],c:0,e:"Bellaso opublikował opis algorytmu w 1553 roku. Nazwę szyfru później utrwaliło nazwisko Vigenère’a."},
    {q:"Jaką relację opisuje kongruencja $a \\equiv b \\pmod n$?",a:["a i b mają identyczną resztę z dzielenia przez n","a jest większe od b","a i b są liczbami pierwszymi","a jest wynikiem mnożenia b przez n"],c:0,e:"Kongruencja oznacza, że różnica a-b jest podzielna przez n."},
    {q:"Który wzór opisuje szyfrowanie w $\u2124_{26}$?",a:["C_i=(P_i+K_i) mod 26","C_i=P_i×K_i","C_i=(P_i-K_i)×26","C_i=P_i-K_i+1"],c:0,e:"W szyfrze Vigenère’a dodaje się przesunięcie klucza i redukuje wynik modulo 26."},
    {q:"Do czego służy Test Kasiskiego?",a:["Do szacowania długości klucza","Do generowania klucza losowego","Do szybkiego deszyfrowania OTP","Do wyboru alfabetu"],c:0,e:"Powtarzające się fragmenty szyfrogramu wskazują odległości będące wielokrotnościami długości klucza."},
    {q:"Jaka informacja ujawnia Indeks Koincydencji?",a:["Zbieżność częstości występowania liter","Długość hasła w bajtach","Wyłącznie długość wiadomości","Wartość wyznacznika macierzy"],c:0,e:"IC porównuje prawdopodobieństwo, że dwie losowo wybrane litery są identyczne."},
    {q:"Dlaczego klasyczny szyfr Vigenère’a nie zapewnia integralności?",a:["Nie wykrywa manipulacji szyfrogramem","Nie pozwala szyfrować spacji","Używa zbyt krótkiego alfabetu","Automatycznie zmienia wszystkie litery"],c:0,e:"Podstawienie nie zawiera mechanizmu zabezpieczającego przed zmianami ani tagu uwierzytelniającego."},
    {q:"Co jest wymagane do doskonałej tajności One-Time Pad?",a:["Losowy klucz tej samej długości co wiadomość użyty jeden raz","Krótki słownikowy klucz","Powtarzanie klucza co dwa bloki","Użycie znanego klucza Vigenère’a"],c:0,e:"Klucz musi być naprawdę losowy, tajny i dłuższego ciągu nie wolno ponownie używać."},
    {q:"Co bada kryptoanaliza?",a:["Słabości i sposób łamania systemów kryptograficznych","Wyłącznie historię szyfrów","Tylko tworzenie szyfrogramów","Wyłącznie hasła użytkowników"],c:0,e:"Kryptoanaliza sprawdza odporność systemu i bada odzyskiwanie wiadomości lub klucza."},
    {q:"W którym roku opisano szyfr autokluczowy w dziele Vigenère’a?",a:["1586","1467","1917","1854"],c:0,e:"Blaise de Vigenère opublikował swoje traktaty o kryptografii w 1586 roku."},
    {q:"Dlaczego ponowne użycie klucza strumieniowego jest groźne?",a:["Pozwala powiązać wynik i odsłonić część tekstów jawnych","Zwiększa tylko rozmiar pliku","Zamienia szyfr na szyfr podstawieniowy","Usuwa wszystkie szyfrogramy"],c:0,e:"Przykładem są ataki Two-Time Pad oraz błędy protokołu WEP."}
  ];
  let quizIndex=0,quizScore=0,quizLocked=false;

  function shuffledQuizOptions(item) {
    const options=item.a.map((answer,index)=>({answer,index}));
    for(let i=options.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [options[i],options[j]]=[options[j],options[i]];
    }
    return options;
  }

  function renderQuiz(){
    const content=document.getElementById("quizContent");
    const item=quiz[quizIndex];
    const options=shuffledQuizOptions(item);
    document.getElementById("quizProgress").textContent=`Pytanie ${quizIndex+1} / ${quiz.length}`;
    document.getElementById("quizProgressBar").style.width=`${((quizIndex+1)/quiz.length)*100}%`;
    quizLocked=false;
    content.innerHTML=`<div class="quiz-question">${item.q}</div><div class="quiz-options">${options.map((option,i)=>`<button class="quiz-option" data-answer="${option.index}">${String.fromCharCode(65+i)}. ${option.answer}</button>`).join("")}</div><div id="quizFeedback"></div>`;
    content.querySelectorAll(".quiz-option").forEach(button=>button.addEventListener("click",()=>{
      if(quizLocked)return;
      quizLocked=true;
      const chosen=Number(button.dataset.answer);
      content.querySelectorAll(".quiz-option").forEach(b=>{
        b.disabled=true;
        const optionIndex=Number(b.dataset.answer);
        if(optionIndex===item.c)b.classList.add("correct");
        if(optionIndex===chosen&&chosen!==item.c)b.classList.add("incorrect");
      });
      if(chosen===item.c)quizScore++;
      document.getElementById("quizFeedback").innerHTML=`<div class="quiz-feedback"><b>${chosen===item.c?"Prawidłowa odpowiedź":"Niepoprawna odpowiedź"}</b><br>${item.e}</div><button class="button button-primary" style="margin-top:12px" id="nextQuiz">Dalej</button>`;
      document.getElementById("nextQuiz").addEventListener("click",()=>{
        quizIndex++;
        if(quizIndex<quiz.length)renderQuiz();else renderQuizSummary();
      });
    }));
  }
  function renderQuizSummary(){
    const percent=quizScore/quiz.length;
    const rank=percent===1?"Mistrz Kryptologii":percent>=.7?"Analityk Zaawansowany":percent>=.4?"Szkolny Łamacz Szyfrów":"Kadet do dalszej nauki";
    document.getElementById("quizProgress").textContent="Podsumowanie";
    document.getElementById("quizProgressBar").style.width="100%";
    document.getElementById("quizContent").innerHTML=`<div class="quiz-summary"><span>Twój wynik</span><strong>${quizScore}/${quiz.length}</strong><h3>${rank}</h3><p>${percent===1?"Doskonała znajomość historii, matematyki i kryptoanalizy!":percent>=.7?"Bardzo dobry wynik. Masz solidne podstawy.":percent>=.4?"Dobry start. Wróć do modułów i jeszcze raz prześledź mechanizm.":"Warto ponownie przejść przez tabulę, wzory i oś czasu."}</p><button class="button button-primary" id="restartQuiz">Rozwiąż ponownie</button></div>`;
    document.getElementById("restartQuiz").addEventListener("click",()=>{quizIndex=0;quizScore=0;renderQuiz()});
  }
  renderQuiz();

  const menuToggle=document.getElementById("menuToggle");
  const navLinks=document.getElementById("navLinks");
  menuToggle.addEventListener("click",()=>{
    const open=navLinks.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded",String(open));
    document.body.classList.toggle("menu-open",open);
  });
  navLinks.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>{navLinks.classList.remove("open");document.body.classList.remove("menu-open");menuToggle.setAttribute("aria-expanded","false")}));

  const observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{if(entry.isIntersecting)entry.target.classList.add("visible")});
  },{threshold:.12});
  document.querySelectorAll(".reveal").forEach(el=>observer.observe(el));

  const sections=[...document.querySelectorAll(".section-observed")];
  const navItems=[...document.querySelectorAll(".nav-links a")];
  const sectionObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        navItems.forEach(a=>a.classList.toggle("active",a.getAttribute("href")==="#"+entry.target.id));
      }
    });
  },{rootMargin:"-30% 0px -60%",threshold:0});
  sections.forEach(s=>sectionObserver.observe(s));

  const backToTop=document.getElementById("backToTop");
  window.addEventListener("scroll",()=>backToTop.classList.toggle("visible",window.scrollY>600),{passive:true});
  backToTop.addEventListener("click",()=>window.scrollTo({top:0,behavior:"smooth"}));
});
