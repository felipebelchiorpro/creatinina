document.addEventListener('DOMContentLoaded', () => {
    // Elementos do Formulário
    const form = document.getElementById('calculator-form');
    const resultCard = document.getElementById('result-card');
    const resultPlaceholder = document.querySelector('.result-placeholder');
    const resultContent = document.getElementById('result-content');
    
    // Displays
    const gfrValueEl = document.getElementById('gfr-value');
    const stageLabelEl = document.getElementById('stage-label');
    const stageDescEl = document.getElementById('stage-desc');
    
    // Inputs
    const nascimentoInput = document.getElementById('nascimento');
    const idadeInput = document.getElementById('idade');
    const creatininaInput = document.getElementById('creatinina');

    // Estados locais
    let currentGfrData = null;

    // Focar no campo de nascimento para produtividade imediata
    if (nascimentoInput) nascimentoInput.focus();

    // Lógica de cálculo da Idade através do Mês/Ano de nascimento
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
                        idadeInput.style.backgroundColor = 'var(--color-green-bg)';
                        
                        setTimeout(() => {
                            idadeInput.style.backgroundColor = '';
                        }, 800);

                        // Disparar cálculo com a nova idade
                        triggerLiveCalculation();

                        // Otimização de teclado: focar automaticamente na creatinina após autocalcular a idade
                        if (creatininaInput) {
                            setTimeout(() => creatininaInput.focus(), 100);
                        }
                    }
                }
            }
        });
    }

    // Formatar entrada de Creatinina (Ex: auto formatar '122' para '1,22')
    if (creatininaInput) {
        creatininaInput.addEventListener('input', (e) => {
            let val = e.target.value.replace(/[^0-9.,]/g, '');

            // Prevenir múltiplos pontos/vírgulas
            const matches = val.match(/[.,]/g);
            if (matches && matches.length > 1) {
                val = val.slice(0, -1);
            }

            // Formatação automática para 3 caracteres sem pontuação (Ex: 125 -> 1,25)
            if (val.length === 3 && !val.includes(',') && !val.includes('.')) {
                val = val.substring(0, 1) + ',' + val.substring(1);
            }

            e.target.value = val;
            triggerLiveCalculation();
        });
    }

    // Registrar observadores de eventos para idade
    if (idadeInput) {
        idadeInput.addEventListener('input', () => {
            triggerLiveCalculation();
        });
    }

    // Registrar observadores de eventos para sexo
    const sexRadios = document.getElementsByName('sexo');
    sexRadios.forEach(radio => {
        radio.addEventListener('change', () => {
            triggerLiveCalculation();
        });
    });

    // Função que dispara o cálculo dinâmico da TFG e atualiza a UI
    function triggerLiveCalculation() {
        const sexoEl = form.querySelector('input[name="sexo"]:checked');
        if (!sexoEl) return;
        
        const sexo = sexoEl.value; // 'F' ou 'M'
        const idade = parseInt(idadeInput.value, 10);
        let crRaw = creatininaInput.value;
        crRaw = crRaw.replace(',', '.');
        const cr = parseFloat(crRaw);

        if (isNaN(idade) || isNaN(cr) || cr <= 0) {
            // Se os dados estiverem incompletos, reverter visual para o placeholder
            if (resultPlaceholder.classList.contains('hidden')) {
                resultContent.classList.add('hidden');
                resultPlaceholder.classList.remove('hidden');
                resultCard.classList.remove('state-green', 'state-yellow', 'state-orange', 'state-red');
            }
            currentGfrData = null;
            return;
        }

        // Lógica da Fórmula CKD-EPI 2021 (padrão sem raça)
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

        // Estágios KDIGO e Cores Visuais correspondentes
        let stageCode, stageDesc, colorState;

        if (gfr >= 90) {
            stageCode = 'G1';
            stageDesc = 'Normal ou elevada';
            colorState = 'state-green';
        } else if (gfr >= 60) {
            stageCode = 'G2';
            stageDesc = 'Levemente diminuída';
            colorState = 'state-yellow';
        } else if (gfr >= 45) {
            stageCode = 'G3a';
            stageDesc = 'Diminuída de forma leve a moderada';
            colorState = 'state-orange';
        } else if (gfr >= 30) {
            stageCode = 'G3b';
            stageDesc = 'Diminuída de forma moderada a grave';
            colorState = 'state-orange';
        } else if (gfr >= 15) {
            stageCode = 'G4';
            stageDesc = 'Severamente diminuída';
            colorState = 'state-red';
        } else {
            stageCode = 'G5';
            stageDesc = 'Falência renal';
            colorState = 'state-red';
        }

        // Salvar detalhes atuais do cálculo
        currentGfrData = {
            sexo: sexo === 'M' ? 'Masculino' : 'Feminino',
            sexoCode: sexo,
            idade: idade,
            creatinina: cr,
            gfr: roundedGfr,
            stage: stageCode,
            stageDesc: stageDesc,
            colorState: colorState
        };

        // Atualizar UI com o valor numérico (animado) e classificação
        animateValue(gfrValueEl, parseFloat(gfrValueEl.textContent) || 0, parseFloat(roundedGfr), 450);
        
        stageLabelEl.textContent = `Estágio ${stageCode}`;
        stageDescEl.textContent = stageDesc;

        // Atualizar estilos de borda do Card de Resultados
        resultCard.classList.remove('state-green', 'state-yellow', 'state-orange', 'state-red');
        resultCard.classList.add(colorState);

        // Alternar placeholders
        if (resultPlaceholder.classList.contains('hidden') === false) {
            resultPlaceholder.classList.add('hidden');
            resultContent.classList.remove('hidden');
        }
    }

    // Lógica do formulário submit
    form.addEventListener('submit', (e) => {
        e.preventDefault();
    });

    // Limpar o formulário e redefinir a UI
    function clearForm() {
        form.reset();
        document.getElementById('sexo-f').checked = true;
        
        resultContent.classList.add('hidden');
        resultPlaceholder.classList.remove('hidden');
        resultCard.classList.remove('state-green', 'state-yellow', 'state-orange', 'state-red');
        
        currentGfrData = null;
        
        idadeInput.style.backgroundColor = '';
        if (nascimentoInput) nascimentoInput.focus();
    }

    // Atalhos Globais de Teclado
    document.addEventListener('keydown', (e) => {
        const activeEl = document.activeElement;
        const activeTag = activeEl ? activeEl.tagName.toLowerCase() : '';

        // Pressionar M ou F a qualquer momento altera o sexo biológico instantaneamente
        if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.altKey && !e.metaKey) {
            const radioM = document.getElementById('sexo-m');
            if (radioM) {
                radioM.checked = true;
                triggerLiveCalculation();
                e.preventDefault();
            }
        } else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.altKey && !e.metaKey) {
            const radioF = document.getElementById('sexo-f');
            if (radioF) {
                radioF.checked = true;
                triggerLiveCalculation();
                e.preventDefault();
            }
        }

        // ESC limpa os campos e foca para o próximo paciente
        if (e.key === 'Escape') {
            e.preventDefault();
            clearForm();
        }
    });

    // Função de animação fluida para números de TFG
    function animateValue(obj, start, end, duration) {
        let startTimestamp = null;
        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / duration, 1);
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
