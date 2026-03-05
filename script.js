document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('calculator-form');
    const resultCard = document.getElementById('result-card');
    const resultPlaceholder = document.querySelector('.result-placeholder');
    const resultContent = document.getElementById('result-content');
    const gfrValueEl = document.getElementById('gfr-value');
    const stageLabelEl = document.getElementById('stage-label');
    const stageDescEl = document.getElementById('stage-desc');
    const nascimentoInput = document.getElementById('nascimento');
    const idadeInput = document.getElementById('idade');

    // Auto-calculate age based on month/year selected
    if (nascimentoInput && idadeInput) {
        nascimentoInput.addEventListener('input', (e) => {
            let val = e.target.value.replace(/\D/g, '');
            if (val.length >= 2) {
                val = val.substring(0, 2) + '/' + val.substring(2, 6);
            }
            e.target.value = val;

            if (val.length === 7) {
                const [monthStr, yearStr] = val.split('/');
                const month = parseInt(monthStr, 10);
                const year = parseInt(yearStr, 10);

                if (month >= 1 && month <= 12 && year > 1900 && year <= new Date().getFullYear()) {
                    const birthDate = new Date(year, month - 1);
                    const today = new Date();

                    let age = today.getFullYear() - birthDate.getFullYear();
                    const m = today.getMonth() - birthDate.getMonth();

                    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
                        age--;
                    }

                    if (age >= 0) {
                        idadeInput.value = age;
                        idadeInput.style.transition = 'background-color 0.3s ease';
                        idadeInput.style.backgroundColor = '#d1fae5';
                        setTimeout(() => {
                            idadeInput.style.backgroundColor = '';
                        }, 800);
                    }
                }
            }
        });
    }

    // Prevent invalid characters on Creatinine input
    const creatininaInput = document.getElementById('creatinina');
    if (creatininaInput) {
        creatininaInput.addEventListener('input', (e) => {
            // Allow only numbers, dot and comma
            let val = e.target.value.replace(/[^0-9.,]/g, '');

            // Prevent multiple dots/commas
            const matches = val.match(/[.,]/g);
            if (matches && matches.length > 1) {
                val = val.slice(0, -1);
            }

            // Auto format '122' to '1,22'
            // Only apply if there is no comma/dot yet and length is exactly 3
            if (val.length === 3 && !val.includes(',') && !val.includes('.')) {
                val = val.substring(0, 1) + ',' + val.substring(1);
            }

            e.target.value = val;
        });
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();

        // Get form values
        const sexo = form.elements['sexo'].value; // 'F' or 'M'
        const idade = parseInt(form.elements['idade'].value, 10);

        // Handle comma or dot for Creatinine
        let crRaw = form.elements['creatinina'].value;
        crRaw = crRaw.replace(',', '.');
        const cr = parseFloat(crRaw);

        if (isNaN(idade) || isNaN(cr) || cr <= 0) return;

        // Calculate GFR (CKD-EPI 2021)
        let kappa, alpha, sexMultiplier;

        if (sexo === 'F') {
            kappa = 0.7;
            alpha = -0.241;
            sexMultiplier = 1.012;
        } else {
            kappa = 0.9;
            alpha = -0.302;
            sexMultiplier = 1;
        }

        const ratio = cr / kappa;
        const minRatio = Math.min(ratio, 1);
        const maxRatio = Math.max(ratio, 1);

        const gfr = 142 * Math.pow(minRatio, alpha) * Math.pow(maxRatio, -1.200) * Math.pow(0.9938, idade) * sexMultiplier;

        const roundedGfr = gfr.toFixed(1);

        // Determine KDIGO Classification and Color State
        let stageCode, stageDesc, colorState;

        if (gfr >= 90) {
            stageCode = 'G1';
            stageDesc = 'Normal ou elevada';
            colorState = 'state-green';
        } else if (gfr >= 60) {
            // 60-89
            stageCode = 'G2';
            stageDesc = 'Levemente diminuída';
            colorState = 'state-yellow';
        } else if (gfr >= 45) {
            // 45-59
            stageCode = 'G3a';
            stageDesc = 'Diminuída de forma leve a moderada';
            colorState = 'state-orange';
        } else if (gfr >= 30) {
            // 30-44
            stageCode = 'G3b';
            stageDesc = 'Diminuída de forma moderada a grave';
            colorState = 'state-orange';
        } else if (gfr >= 15) {
            // 15-29
            stageCode = 'G4';
            stageDesc = 'Severamente diminuída';
            colorState = 'state-red';
        } else {
            // < 15
            stageCode = 'G5';
            stageDesc = 'Falência renal';
            colorState = 'state-red';
        }

        // Update UI
        // Animate the number change
        animateValue(gfrValueEl, parseFloat(gfrValueEl.textContent) || 0, parseFloat(roundedGfr), 600);

        stageLabelEl.textContent = `Estágio ${stageCode}`;
        stageDescEl.textContent = stageDesc;

        // Reset and apply card classes
        resultCard.classList.remove('state-green', 'state-yellow', 'state-orange', 'state-red');

        // Slight delay to allow reflow and animation
        setTimeout(() => {
            resultCard.classList.add(colorState);
        }, 50);

        // Toggle visibility
        if (!resultPlaceholder.classList.contains('hidden')) {
            resultPlaceholder.classList.add('hidden');
            resultContent.classList.remove('hidden');
        }

        // Prepare text for Clipboard
        window.currentReportText = `TFG Estimada: ${roundedGfr} mL/min/1,73m² (Fórmula CKD-EPI 2021)\nEstágio KDIGO: ${stageCode} (${stageDesc})\nParâmetros utilizados: Sexo ${sexo === 'M' ? 'Masculino' : 'Feminino'}, Idade ${idade} anos, Creatinina Sérica ${cr.toFixed(2)} mg/dL.`;
    });

    // Copy to clipboard logic
    const copyBtn = document.getElementById('btn-copy');
    if (copyBtn) {
        copyBtn.addEventListener('click', async () => {
            if (!window.currentReportText) return;

            try {
                await navigator.clipboard.writeText(window.currentReportText);
                const originalText = copyBtn.innerHTML;
                copyBtn.innerHTML = `
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M9 16.17L4.83 12L3.41 13.41L9 19L21 7L19.59 5.59L9 16.17Z" fill="currentColor"/>
                    </svg>
                    Copiado!
                `;
                copyBtn.style.backgroundColor = 'var(--color-green)';
                copyBtn.style.color = 'white';
                copyBtn.style.borderColor = 'var(--color-green)';

                setTimeout(() => {
                    copyBtn.innerHTML = originalText;
                    copyBtn.style.backgroundColor = '';
                    copyBtn.style.color = '';
                    copyBtn.style.borderColor = '';
                }, 2000);
            } catch (err) {
                console.error('Falha ao copiar:', err);
                alert('Não foi possível copiar o texto automaticamente.');
            }
        });
    }

    // Simple number animation function
    function animateValue(obj, start, end, duration) {
        let startTimestamp = null;
        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / duration, 1);
            // Ease out cubic
            const easeProgress = 1 - Math.pow(1 - progress, 3);
            const currentVal = (start + (end - start) * easeProgress).toFixed(1);
            obj.innerHTML = currentVal;
            if (progress < 1) {
                window.requestAnimationFrame(step);
            } else {
                obj.innerHTML = end.toFixed(1);
            }
        };
        window.requestAnimationFrame(step);
    }
});
