document.getElementById('simulationForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    document.getElementById('welcomeState').classList.add('hidden');
    document.getElementById('loading').classList.remove('hidden');
    document.getElementById('resultsContent').classList.add('hidden');

    const initialInvestment = parseFloat(document.getElementById('initialInvestment').value);
    const years = parseInt(document.getElementById('years').value);
    const expectedReturn = parseFloat(document.getElementById('expectedReturn').value) / 100;
    const volatility = parseFloat(document.getElementById('volatility').value) / 100;
    const simulationsCount = parseInt(document.getElementById('simulations').value);

    try {
        const response = await fetch('http://127.0.0.1:3000/api/simulate', {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ initialInvestment, years, expectedReturn, volatility, simulationsCount })
        });

        if (!response.ok) throw new Error('სერვერის შეცდომა');
        const data = await response.json();
        
        // ჯერ ვაჩენთ ბლოკს, რომ Chart.js-მა ზომა სწორად დაინახოს
        document.getElementById('loading').classList.add('hidden');
        document.getElementById('resultsContent').classList.remove('hidden');
        
        displayResults(data, years, initialInvestment);
    } catch (error) {
        alert('კავშირის შეცდომა! ჩართეთ Node.js ბექენდი ტერმინალში (node server.js)');
        document.getElementById('loading').classList.add('hidden');
        document.getElementById('welcomeState').classList.remove('hidden');
    }
});

function animateCounter(elementId, targetValue) {
    const obj = document.getElementById(elementId);
    const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    
    let startTimestamp = null;
    const duration = 1000;
    
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const currentValue = Math.floor(progress * targetValue);
        obj.innerText = formatter.format(currentValue);
        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}

let chartInstance = null;

function displayResults(data, years, initialInvestment) {
    animateCounter('medianResult', data.metrics.median);
    animateCounter('optimisticResult', data.metrics.p90);
    animateCounter('pessimisticResult', data.metrics.p10);

    // ქართული ტექსტური ანალიზის გენერირება
    generateSummary(data, initialInvestment, years);

    const ctx = document.getElementById('simulationChart').getContext('2d');
    if (chartInstance) { chartInstance.destroy(); }

    const labels = Array.from({length: years + 1}, (_, i) => `წელი ${i}`);

    const datasets = data.trajectories.slice(0, 25).map((trajectory, index) => {
        return {
            label: `სცენარი ${index + 1}`,
            data: trajectory,
            borderColor: index === 0 ? '#10b981' : index === 1 ? '#ef4444' : 'rgba(59, 130, 246, 0.22)',
            borderWidth: index < 2 ? 3 : 1.2,
            pointRadius: 0,
            hoverBorderWidth: 4,
            hoverBorderColor: '#ffffff',
            tension: 0.15
        };
    });

    chartInstance = new Chart(ctx, {
        type: 'line',
        data: { labels: labels, datasets: datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                duration: 1200,
                easing: 'easeOutQuart'
            },
            interaction: { mode: 'nearest', intersect: false },
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { color: 'rgba(255, 255, 255, 0.03)' }, ticks: { color: '#9ca3af' } },
                y: { grid: { color: 'rgba(255, 255, 255, 0.03)' }, ticks: { color: '#9ca3af', callback: value => '$' + value.toLocaleString() } }
            }
        }
    });
}

// ფუნქცია, რომელიც წერს ქართულ ანალიზს
function generateSummary(data, initial, years) {
    const analysisElement = document.getElementById('analysisText');
    const p10 = data.metrics.p10;
    const median = data.metrics.median;
    const p90 = data.metrics.p90;
    
    const isProfitable = p10 > initial;
    const growthPotential = ((p90 - initial) / initial * 100).toFixed(0);
    const riskLevel = (p10 < initial * 0.8) ? "მაღალი" : "ზომიერი";

    let text = `
        ჩატარებულმა <b>მონტე კარლოს სიმულაციამ</b> პორტფელის ${years}-წლიანი ვადით მოდელირებისას აჩვენა შემდეგი კანონზომიერებები: <br><br>
        
        • <b>რატომ ვაკეთებთ ამ გამოთვლას?</b> ჩვენ ვიყენებთ <i>გეომეტრიული ბრაუნის მოძრაობის</i> ფორმულას. ეს ფინანსური სტანდარტია, რადგან ის ითვალისწინებს, რომ აქტივის ფასი შემთხვევითად მერყეობს, მაგრამ გრძელვადიანად მიჰყვება თქვენს მიერ მითითებულ Target Return-ს და ვოლატილობას. <br><br>
        
        • <b>რისკების ინტერპრეტაცია (p10):</b> თქვენი პორტფელის კაპიტალის დანაკარგის რისკი არის <b>${riskLevel}</b>. 
        ${isProfitable 
            ? `<span class="highlight-green">ყველაზე არახელსაყრელ, პესიმისტურ პირობებშიც კი (10%-იანი ალბათობის ზღვარი), კაპიტალი ინარჩუნებს ზრდას და შეადგენს $${p10.toLocaleString()}-ს.</span>` 
            : `<span class="highlight-red">ბაზრის კრიზისული სცენარის შემთხვევაში, არსებობს საფრთხე, რომ თქვენი საწყისი ინვესტიცია შემცირდეს $${p10.toLocaleString()}-მდე (Value-at-Risk ზღვარი).</span>`} <br><br>
        
        • <b>ყველაზე რეალური მოლოდინი (p50):</b> 50%-იანი ალბათობით, თქვენი პორტფელი მიაღწევს <b>$${median.toLocaleString()}</b>-ს. ეს არის მედიანური, ყველაზე სტაბილური პროგნოზი. <br><br>
        
        • <b>ზრდის მაქსიმალური ჭერი (p90):</b> საუკეთესო სცენარების განვითარების შემთხვევაში (ტოპ 10% შედეგები), პორტფელს აქვს <b>${growthPotential}%-იანი ზრდის პოტენციალი</b> და კაპიტალი შეიძლება ავიდეს $${p90.toLocaleString()}-მდე. <br><br>
        
        <b>საბოლოო დასკვნა:</b> მოცემული რისკ-ფაქტორებით, ეს მოდელი ${riskLevel === "მაღალი" ? "საჭიროებს აქტივების უფრო მეტ დივერსიფიკაციას რყევების შესამცირებლად" : "გამოიყურება სტაბილურად საინვესტიციო მიზნებისთვის"}.
    `;
    
    analysisElement.innerHTML = text;
}