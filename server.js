const express = require('express');
const cors = require('cors');
const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// მონტე კარლოს სიმულაციის ალგორითმი (გეომეტრიული ბრაუნის მოძრაობა)
app.post('/api/simulate', (req, res) => {
    const { initialInvestment, years, expectedReturn, volatility, simulationsCount } = req.body;

    let allTrajectories = [];

    for (let i = 0; i < simulationsCount; i++) {
        let trajectory = [initialInvestment];
        let currentPrice = initialInvestment;

        for (let year = 1; year <= years; year++) {
            // შემთხვევითი ნორმალური განაწილება (Box-Muller ტრანსფორმაცია)
            let u1 = Math.random();
            let u2 = Math.random();
            let randStdNormal = Math.sqrt(-2.0 * Math.log(u1)) * Math.sin(2.0 * Math.PI * u2);

            // ფასის ცვლილების ფორმულა
            let drift = (expectedReturn - 0.5 * Math.pow(volatility, 2));
            let shock = volatility * randStdNormal;
            currentPrice = currentPrice * Math.exp(drift + shock);
            
            trajectory.push(Math.round(currentPrice));
        }
        allTrajectories.push(trajectory);
    }

    // ფინალური წლების შედეგების ექსტრაქცია რისკის პროცენტებისთვის
    let finalValues = allTrajectories.map(t => t[t.length - 1]).sort((a, b) => a - b);
    
    const p10Index = Math.floor(simulationsCount * 0.1);
    const p50Index = Math.floor(simulationsCount * 0.5);
    const p90Index = Math.floor(simulationsCount * 0.9);

    res.json({
        trajectories: allTrajectories,
        metrics: {
            p10: finalValues[p10Index],
            median: finalValues[p50Index],
            p90: finalValues[p90Index]
        }
    });
});

app.listen(PORT, () => {
    console.log(`მონტე კარლოს სერვერი გაშვებულია პორტზე: http://localhost:${PORT}`);
});