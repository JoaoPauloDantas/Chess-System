const board = document.getElementById("board");
const restartButton = document.getElementById("restartButton");
const moveHistoryContainer = document.getElementById("moveHistory");
let contadorJogadas = 1;

// JOguinho de xadrez, joãozinho 30 rei dos fontes, aqui está o backend do jogo
const pieces = [
    "♜","♞","♝","♛","♚","♝","♞","♜",
    "♟","♟","♟","♟","♟","♟","♟","♟",
    "","","","","","","","",
    "","","","","","","","",
    "","","","","","","","",
    "","","","","","","","",
    "♙","♙","♙","♙","♙","♙","♙","♙",
    "♖","♘","♗","♕","♔","♗","♘","♖"
];

const imagensPecas = {
    // Peças Brancas
    "♙": "https://upload.wikimedia.org/wikipedia/commons/4/45/Chess_plt45.svg",
    "♖": "https://upload.wikimedia.org/wikipedia/commons/7/72/Chess_rlt45.svg",
    "♘": "https://upload.wikimedia.org/wikipedia/commons/7/70/Chess_nlt45.svg",
    "♗": "https://upload.wikimedia.org/wikipedia/commons/b/b1/Chess_blt45.svg",
    "♕": "https://upload.wikimedia.org/wikipedia/commons/1/15/Chess_qlt45.svg",
    "♔": "https://upload.wikimedia.org/wikipedia/commons/4/42/Chess_klt45.svg",

    // Peças Pretas, no xadrez tem peças pretas então é só não cagar regra
    "♟": "https://upload.wikimedia.org/wikipedia/commons/c/c7/Chess_pdt45.svg",
    "♜": "https://upload.wikimedia.org/wikipedia/commons/f/ff/Chess_rdt45.svg",
    "♞": "https://upload.wikimedia.org/wikipedia/commons/e/ef/Chess_ndt45.svg",
    "♝": "https://upload.wikimedia.org/wikipedia/commons/9/98/Chess_bdt45.svg",
    "♛": "https://upload.wikimedia.org/wikipedia/commons/4/47/Chess_qdt45.svg",
    "♚": "https://upload.wikimedia.org/wikipedia/commons/f/f0/Chess_kdt45.svg"
};

const estadoInicial = [
    "♜","♞","♝","♛","♚","♝","♞","♜",
    "♟","♟","♟","♟","♟","♟","♟","♟",
    "","","","","","","","",
    "","","","","","","","",
    "","","","","","","","",
    "","","","","","","","",
    "♙","♙","♙","♙","♙","♙","♙","♙",
    "♖","♘","♗","♕","♔","♗","♘","♖"
];

let selectedSquareIndex = null;
let turnoAtual = "W"; // "W" = Brancas, "B" = Pretas
let movimentosPossiveis = [];
let casasAmeacadas = [];
let ultimoMovimento = null;
let roqueBrancasCurto = true;
let roqueBrancasLongo = true;
let roquePretasCurto = true;
let roquePretasLongo = true;

// Modo de jogo: "local" (dois jogadores no mesmo aparelho), "amigo" (online por link) ou "computador".
// O código desses modos fica em modos.js
let modoJogo = "local";
let minhaCor = "W";

// Peças que acabaram de mexer e devem deslizar até a casa nova: [origem, destino]
let animacoesPendentes = [];
const DURACAO_MOVIMENTO = 220;

// Fim de partida e escolha da promoção
let partidaEncerrada = false;
let escolhendoPromocao = false;
let perguntaAberta = false;

// Regras de empate: repetição de posição e regra dos 50 lances
let contagemPosicoes = {};
let meioLancesSemCapturaOuPeao = 0;
let resultadoPartida = "*";
let resultadoTexto = "";

function obterCorDaPeca(peca) {
    if (peca === "") return null;
    const pecasBrancas = ["♙", "♖", "♘", "♗", "♕", "♔"];
    return pecasBrancas.includes(peca) ? "W" : "B";
}

// escolhaPronta vem do amigo ou do computador; sem ela, pergunta para quem está jogando
function promoverPeca(index, peca, escolhaPronta) {
    const cor = obterCorDaPeca(peca);
    const opcoes = cor === "W"
        ? { D: "♕", T: "♖", B: "♗", C: "♘" }
        : { D: "♛", T: "♜", B: "♝", C: "♞" };

    // A escolha vem da janela de promoção, do amigo ou do computador
    let escolha = escolhaPronta;
    if (!opcoes[escolha]) escolha = "D";
    pieces[index] = opcoes[escolha];
    return escolha;
}

function ehEnPassant(fromIndex, toIndex, peca) {
    if ((peca !== "♙" && peca !== "♟") || pieces[toIndex] !== "") {
        return false;
    }

    const fromRow = Math.floor(fromIndex / 8);
    const fromCol = fromIndex % 8;
    const toRow = Math.floor(toIndex / 8);
    const toCol = toIndex % 8;

    if (Math.abs(toRow - fromRow) !== 1 || Math.abs(toCol - fromCol) !== 1) {
        return false;
    }

    if (!ultimoMovimento) {
        return false;
    }

    const [lastFrom, lastTo, lastPiece] = ultimoMovimento;
    const lastRow = Math.floor(lastTo / 8);
    const lastCol = lastTo % 8;

    if (peca === "♙") {
        const capturedIndex = (toRow + 1) * 8 + toCol;
        return lastPiece === "♟" && lastFrom === lastTo - 16 && lastRow === fromRow && lastCol === toCol && pieces[capturedIndex] === "♟";
    }

    if (peca === "♟") {
        const capturedIndex = (toRow - 1) * 8 + toCol;
        return lastPiece === "♙" && lastFrom === lastTo + 16 && lastRow === fromRow && lastCol === toCol && pieces[capturedIndex] === "♙";
    }

    return false;
}

function criarTabuleiro() {
    board.innerHTML = "";

    // Quem joga de Pretas online vê o tabuleiro do seu lado
    const invertido = modoJogo !== "local" && minhaCor === "B";

    const corEmXeque = reiEstaEmXeque(turnoAtual) ? turnoAtual : null;
    const casaReiEmXeque = corEmXeque ? encontrarRei(corEmXeque) : -1;

    for (let pos = 0; pos < 64; pos++) {
            const index = invertido ? 63 - pos : pos;
            const row = Math.floor(index / 8);
            const col = index % 8;
            const square = document.createElement("div");
            square.classList.add("square");

            // Coordenadas na borda: números na coluna da esquerda, letras na linha de baixo
            if (pos % 8 === 0) {
                const num = document.createElement("span");
                num.className = "coord coord-linha";
                num.textContent = 8 - row;
                square.appendChild(num);
            }
            if (pos >= 56) {
                const letra = document.createElement("span");
                letra.className = "coord coord-coluna";
                letra.textContent = "abcdefgh"[col];
                square.appendChild(letra);
            }

            if (ultimoMovimento && (index === ultimoMovimento[0] || index === ultimoMovimento[1])) {
                square.classList.add("ultimo");
            }

            if (index === casaReiEmXeque) {
                square.classList.add("xeque");
            }

            if ((row + col) % 2 === 0) {
                square.classList.add("white");
            } else {
                square.classList.add("black");
            }

            const caracterePeca = pieces[index];
            if (caracterePeca !== "") {
                const img = document.createElement("img");
                img.src = imagensPecas[caracterePeca];
                img.alt = caracterePeca;
                square.appendChild(img);
            }

            square.dataset.index = index;

            if (index === selectedSquareIndex) {
                square.classList.add("selected");
            }

            if (movimentosPossiveis.includes(index)) {
                square.classList.add("possible-move");
            }

            if (casasAmeacadas.includes(index)) {
                square.classList.add("threatened");
            }

            square.addEventListener("click", () => tratarCliqueNaCasa(index));
            board.appendChild(square);
    }

    atualizarJogadores(invertido);
    atualizarBotaoSalvar();

    if (animacoesPendentes.length) {
        animarPecas(animacoesPendentes);
        animacoesPendentes = [];
    }
    if (typeof aoAtualizarTabuleiro === "function") aoAtualizarTabuleiro();
}

// Faz a peça sair da casa de origem e deslizar até o destino (em vez de "pular")
function animarPecas(movimentos) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    movimentos.forEach(([de, para]) => {
        const origem = board.querySelector(`[data-index="${de}"]`);
        const destino = board.querySelector(`[data-index="${para}"]`);
        const img = destino && destino.querySelector("img");
        if (!origem || !img || !img.animate) return;

        const a = origem.getBoundingClientRect();
        const b = destino.getBoundingClientRect();
        img.style.zIndex = 5; // passa por cima das outras peças
        const anim = img.animate(
            [
                { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` },
                { transform: "translate(0, 0)" }
            ],
            { duration: DURACAO_MOVIMENTO, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }
        );
        anim.onfinish = () => { img.style.zIndex = ""; };
    });
}

/* ---------- Faixas dos jogadores (acima e abaixo do tabuleiro) ---------- */

const valorPeca = { P: 1, C: 3, B: 3, T: 5, D: 9 };
const tipoPeca = {
    "♙": "P", "♘": "C", "♗": "B", "♖": "T", "♕": "D",
    "♟": "P", "♞": "C", "♝": "B", "♜": "T", "♛": "D"
};

// Peças que a cor "cor" já capturou, contando o que falta do adversário no tabuleiro
function pecasCapturadasPor(cor) {
    const doAdversario = cor === "W"
        ? ["♟", "♞", "♝", "♜", "♛"]
        : ["♙", "♘", "♗", "♖", "♕"];
    const capturadas = [];
    doAdversario.forEach(p => {
        const inicio = estadoInicial.filter(x => x === p).length;
        const agora = pieces.filter(x => x === p).length;
        for (let i = agora; i < inicio; i++) capturadas.push(p);
    });
    return capturadas;
}

function materialDe(cor) {
    return pieces.reduce((soma, p) => soma + (p && obterCorDaPeca(p) === cor && tipoPeca[p] ? valorPeca[tipoPeca[p]] : 0), 0);
}

function nomeDoJogador(cor) {
    const nomeCor = cor === "W" ? "Brancas" : "Pretas";
    if (modoJogo === "computador") return cor === minhaCor ? `Você (${nomeCor})` : "Computador · ~1500";
    if (modoJogo === "amigo") return cor === minhaCor ? `Você (${nomeCor})` : `Amigo (${nomeCor})`;
    return nomeCor;
}

function atualizarJogadores(invertido) {
    const corDeBaixo = invertido ? "B" : "W";
    const faixas = [
        [document.getElementById("jogadorBaixo"), corDeBaixo],
        [document.getElementById("jogadorTopo"), corDeBaixo === "W" ? "B" : "W"]
    ];

    faixas.forEach(([faixa, cor]) => {
        if (!faixa) return;
        faixa.classList.toggle("da-vez", turnoAtual === cor);
        faixa.classList.toggle("brancas", cor === "W");
        faixa.querySelector(".nome").textContent = nomeDoJogador(cor);

        const caixa = faixa.querySelector(".capturadas");
        caixa.innerHTML = "";
        pecasCapturadasPor(cor).forEach(p => {
            const img = document.createElement("img");
            img.src = imagensPecas[p];
            img.alt = "";
            caixa.appendChild(img);
        });
        const vantagem = materialDe(cor) - materialDe(cor === "W" ? "B" : "W");
        if (vantagem > 0) {
            const mais = document.createElement("span");
            mais.className = "vantagem";
            mais.textContent = "+" + vantagem;
            caixa.appendChild(mais);
        }
    });
}

function movimentoValido(fromIndex, toIndex, peca) {
    if (fromIndex === toIndex) return false;

    const fromRow = Math.floor(fromIndex / 8);
    const fromCol = fromIndex % 8;
    const toRow = Math.floor(toIndex / 8);
    const toCol = toIndex % 8;
    const arrancoLinha = toRow - fromRow;
    const arrancoColuna = toCol - fromCol;

    const pecaDestino = pieces[toIndex];
    if (pecaDestino !== "") {
        const corOrigem = obterCorDaPeca(peca);
        const corDestino = obterCorDaPeca(pecaDestino);
        if (corOrigem === corDestino) return false;
    }

    if (peca === "♙") {
        if (arrancoColuna !== 0) {
            if (arrancoLinha === -1 && Math.abs(arrancoColuna) === 1) {
                return pecaDestino !== "" || ehEnPassant(fromIndex, toIndex, peca);
            }
            return false;
        }
        if (arrancoLinha === -1) return pecaDestino === "";
        if (fromRow === 6 && arrancoLinha === -2) return pieces[fromIndex - 8] === "" && pecaDestino === "";
        return false;
    }

    if (peca === "♟") {
        if (arrancoColuna !== 0) {
            if (arrancoLinha === 1 && Math.abs(arrancoColuna) === 1) {
                return pecaDestino !== "" || ehEnPassant(fromIndex, toIndex, peca);
            }
            return false;
        }
        if (arrancoLinha === 1) return pecaDestino === "";
        if (fromRow === 1 && arrancoLinha === 2) return pieces[fromIndex + 8] === "" && pecaDestino === "";
        return false;
    }

    if (peca === "♖" || peca === "♜") {
        if (fromRow !== toRow && fromCol !== toCol) return false;

        const passoLinha = Math.sign(arrancoLinha);
        const passoCol = Math.sign(arrancoColuna);
        let r = fromRow + passoLinha;
        let c = fromCol + passoCol;

        while (r !== toRow || c !== toCol) {
            if (pieces[r * 8 + c] !== "") return false;
            r += passoLinha;
            c += passoCol;
        }
        return true;
    }

    if (peca === "♗" || peca === "♝") {
        if (Math.abs(arrancoLinha) !== Math.abs(arrancoColuna)) return false;

        const passoLinha = Math.sign(arrancoLinha);
        const passoCol = Math.sign(arrancoColuna);
        let r = fromRow + passoLinha;
        let c = fromCol + passoCol;

        while (r !== toRow || c !== toCol) {
            if (pieces[r * 8 + c] !== "") return false;
            r += passoLinha;
            c += passoCol;
        }
        return true;
    }

    if (peca === "♘" || peca === "♞") {
        const rAbs = Math.abs(arrancoLinha);
        const cAbs = Math.abs(arrancoColuna);
        return (rAbs === 2 && cAbs === 1) || (rAbs === 1 && cAbs === 2);
    }

    if (peca === "♕" || peca === "♛") {
        const ehMovimentoTorre = fromRow === toRow || fromCol === toCol;
        const ehMovimentoBispo = Math.abs(arrancoLinha) === Math.abs(arrancoColuna);

        if (!ehMovimentoTorre && !ehMovimentoBispo) return false;

        const passoLinha = Math.sign(arrancoLinha);
        const passoCol = Math.sign(arrancoColuna);
        let r = fromRow + passoLinha;
        let c = fromCol + passoCol;

        while (r !== toRow || c !== toCol) {
            if (pieces[r * 8 + c] !== "") return false;
            r += passoLinha;
            c += passoCol;
        }
        return true;
    }

    if (peca === "♔" || peca === "♚") {
        if (Math.abs(arrancoLinha) <= 1 && Math.abs(arrancoColuna) <= 1) {
            return true;
        }

        const cor = obterCorDaPeca(peca);
        if (cor === "W") {
            if (fromIndex === 60 && toIndex === 62 && roqueBrancasCurto && pieces[61] === "" && pieces[62] === "") {
                return true;
            }
            if (fromIndex === 60 && toIndex === 58 && roqueBrancasLongo && pieces[59] === "" && pieces[58] === "" && pieces[57] === "") {
                return true;
            }
        } else {
            if (fromIndex === 4 && toIndex === 6 && roquePretasCurto && pieces[5] === "" && pieces[6] === "") {
                return true;
            }
            if (fromIndex === 4 && toIndex === 2 && roquePretasLongo && pieces[3] === "" && pieces[2] === "" && pieces[1] === "") {
                return true;
            }
        }
        return false;
    }
    return false;
}

function encontrarRei(cor) {
    const caractereRei = cor === "W" ? "♔" : "♚";
    return pieces.indexOf(caractereRei);
}

function reiEstaEmXeque(cor) {
    const indexRei = encontrarRei(cor);
    if (indexRei === -1) return false;

    for (let i = 0; i < 64; i++) {
        const peca = pieces[i];
        if (peca !== "" && obterCorDaPeca(peca) !== cor && movimentoValido(i, indexRei, peca)) {
            return true;
        }
    }
    return false;
}

function jogadaDeixaReiEmXeque(fromIndex, toIndex, peca) {
    const pecaOrigemOriginal = pieces[fromIndex];
    const pecaDestinoOriginal = pieces[toIndex];

    pieces[toIndex] = pecaOrigemOriginal;
    pieces[fromIndex] = "";

    const corJogador = obterCorDaPeca(peca);
    const result = reiEstaEmXeque(corJogador);

    pieces[fromIndex] = pecaOrigemOriginal;
    pieces[toIndex] = pecaDestinoOriginal;

    return result;
}

function movimentosLegais(cor) {
    for (let fromIndex = 0; fromIndex < 64; fromIndex++) {
        const peca = pieces[fromIndex];

        if (peca !== "" && obterCorDaPeca(peca) === cor) {
            for (let toIndex = 0; toIndex < 64; toIndex++) {
                if (movimentoValido(fromIndex, toIndex, peca) && !jogadaDeixaReiEmXeque(fromIndex, toIndex, peca)) {
                    return true;
                }
            }
        }
    }
    return false;
}

function xequeMate(cor) {
    return reiEstaEmXeque(cor) && !movimentosLegais(cor);
}

function atualizarDestaques() {
    if (selectedSquareIndex === null) {
        movimentosPossiveis = [];
        casasAmeacadas = [];
        return;
    }

    const pecaSelecionada = pieces[selectedSquareIndex];
    movimentosPossiveis = [];
    casasAmeacadas = [];

    for (let i = 0; i < 64; i++) {
        if (movimentoValido(selectedSquareIndex, i, pecaSelecionada) && !jogadaDeixaReiEmXeque(selectedSquareIndex, i, pecaSelecionada)) {
            movimentosPossiveis.push(i);
        }
    }

    const corOponente = turnoAtual === "W" ? "B" : "W";
    for (let i = 0; i < 64; i++) {
        const peca = pieces[i];
        if (peca !== "" && obterCorDaPeca(peca) === corOponente) {
            for (let j = 0; j < 64; j++) {
                if (movimentoValido(i, j, peca) && pieces[j] !== "" && obterCorDaPeca(pieces[j]) !== corOponente) {
                    casasAmeacadas.push(j);
                }
            }
        }
    }
}

// Letras das peças: em português no histórico da tela, em inglês no arquivo PGN
const letrasPecas = {
    pt: { "♖": "T", "♜": "T", "♘": "C", "♞": "C", "♗": "B", "♝": "B", "♕": "D", "♛": "D", "♔": "R", "♚": "R" },
    en: { "♖": "R", "♜": "R", "♘": "N", "♞": "N", "♗": "B", "♝": "B", "♕": "Q", "♛": "Q", "♔": "K", "♚": "K" }
};
const promocaoEmIngles = { D: "Q", T: "R", B: "B", C: "N" };

// Todas as jogadas da partida, para salvar no final
let registroJogadas = [];

// Quando duas peças iguais podem ir para a mesma casa, a notação diz qual foi (ex.: Cbd2, T1e2).
// Precisa ser chamada ANTES de mexer a peça.
function desambiguacao(de, para, peca) {
    if (peca === "♙" || peca === "♟" || peca === "♔" || peca === "♚") return "";

    const outras = [];
    for (let i = 0; i < 64; i++) {
        if (i !== de && pieces[i] === peca && movimentoValido(i, para, peca) && !jogadaDeixaReiEmXeque(i, para, peca)) {
            outras.push(i);
        }
    }
    if (!outras.length) return "";

    const coluna = "abcdefgh"[de % 8];
    const linha = String(8 - Math.floor(de / 8));
    if (!outras.some(i => i % 8 === de % 8)) return coluna;
    if (!outras.some(i => Math.floor(i / 8) === Math.floor(de / 8))) return linha;
    return coluna + linha;
}

// Notação: Cf3, Dxd5, exd5, e8=D, O-O, com + para xeque e # para mate
function notacaoJogada(j, idioma) {
    const paraCasa = "abcdefgh"[j.para % 8] + (8 - Math.floor(j.para / 8));
    const letra = letrasPecas[idioma][j.peca] || "";
    const captura = j.capturou ? "x" : "";
    let texto;

    if ((j.peca === "♔" || j.peca === "♚") && Math.abs((j.para % 8) - (j.de % 8)) === 2) {
        texto = (j.para % 8) === 6 ? "O-O" : "O-O-O";
    } else if (letra === "") {
        const promo = j.promocao ? "=" + (idioma === "en" ? promocaoEmIngles[j.promocao] : j.promocao) : "";
        texto = (captura ? "abcdefgh"[j.de % 8] + "x" : "") + paraCasa + promo;
    } else {
        texto = letra + (j.desamb || "") + captura + paraCasa;
    }
    return texto + (j.sufixo || "");
}

function adicionarAoHistorico(fromIndex, toIndex, peca, extra = {}) {
    if (!moveHistoryContainer) return;

    const jogada = { de: fromIndex, para: toIndex, peca, ...extra };
    registroJogadas.push(jogada);
    const textoJogada = notacaoJogada(jogada, "pt");

    if (contadorJogadas === 1 && turnoAtual === "W") {
        moveHistoryContainer.innerHTML = "";
    }

    if (turnoAtual === "W") {
        const row = document.createElement("div");
        row.classList.add("move-row");
        row.id = `move-row-${contadorJogadas}`;
        row.innerHTML = `
            <div class="move-number">${contadorJogadas}.</div>
            <div class="move-white">${textoJogada}</div>
            <div class="move-black"></div>
        `;
        moveHistoryContainer.appendChild(row);
    } else {
        const row = document.getElementById(`move-row-${contadorJogadas}`);
        if (row) {
            row.querySelector(".move-black").textContent = textoJogada;
        }
        contadorJogadas++;
    }

    // Destaca a última jogada no histórico
    moveHistoryContainer.querySelectorAll(".atual").forEach(el => el.classList.remove("atual"));
    const celulas = moveHistoryContainer.querySelectorAll(".move-white, .move-black");
    for (let i = celulas.length - 1; i >= 0; i--) {
        if (celulas[i].textContent.trim()) { celulas[i].classList.add("atual"); break; }
    }
    moveHistoryContainer.scrollTop = moveHistoryContainer.scrollHeight;
}

function reiniciarJogo() {
    pieces.splice(0, pieces.length, ...estadoInicial);
    turnoAtual = "W";
    selectedSquareIndex = null;
    movimentosPossiveis = [];
    casasAmeacadas = [];
    ultimoMovimento = null;
    roqueBrancasCurto = true;
    roqueBrancasLongo = true;
    roquePretasCurto = true;
    roquePretasLongo = true;
    
    contadorJogadas = 1;
    registroJogadas = [];
    partidaEncerrada = false;
    resultadoPartida = "*";
    resultadoTexto = "";
    meioLancesSemCapturaOuPeao = 0;
    contagemPosicoes = {};
    registrarPosicao(); // a posição inicial também conta para a repetição
    fecharFimDeJogo();
    if (perguntaAberta) fecharPergunta(false);
    if (escolhendoPromocao) {
        aoEscolherPromocao = null;
        janelaPromocao.hidden = true;
        escolhendoPromocao = false;
    }
    if (moveHistoryContainer) {
        moveHistoryContainer.innerHTML = '<p class="empty-history">Nenhum movimento realizado.</p>';
    }
    
    criarTabuleiro();

    if (typeof aoNovoJogo === "function") aoNovoJogo();
}

restartButton.addEventListener("click", () => {
    reiniciarJogo();
    if (typeof aoReiniciarPeloBotao === "function") aoReiniciarPeloBotao();
});

function limparSelecao() {
    selectedSquareIndex = null;
    movimentosPossiveis = [];
    casasAmeacadas = [];
}

function tratarCliqueNaCasa(index) {
    if (partidaEncerrada || escolhendoPromocao || perguntaAberta) return;

    // Online ou contra o computador, só mexe na sua vez
    if (typeof podeJogar === "function" && !podeJogar()) return;

    const pecaClicada = pieces[index];

    if (selectedSquareIndex === null) {
        if (pecaClicada !== "") {
            const corDaPeca = obterCorDaPeca(pecaClicada);
            if (corDaPeca !== turnoAtual) {
                alert("Não é a sua vez! É a vez das " + (turnoAtual === "W" ? "Brancas" : "Pretas"));
                return;
            }

            selectedSquareIndex = index;
            atualizarDestaques();
            criarTabuleiro();
        }
        return;
    }

    if (selectedSquareIndex === index) {
        limparSelecao();
        criarTabuleiro();
        return;
    }

    // Clicou em outra peça sua: troca a seleção
    if (pecaClicada !== "" && obterCorDaPeca(pecaClicada) === turnoAtual) {
        selectedSquareIndex = index;
        atualizarDestaques();
        criarTabuleiro();
        return;
    }

    const de = selectedSquareIndex;
    const pecaSelecionada = pieces[de];

    if (!movimentoValido(de, index, pecaSelecionada)) {
        alert("Movimento inválido para esta peça!");
        limparSelecao();
        criarTabuleiro();
        return;
    }

    if (jogadaDeixaReiEmXeque(de, index, pecaSelecionada)) {
        alert("Movimento inválido! Você está deixando o rei em xeque.");
        limparSelecao();
        criarTabuleiro();
        return;
    }

    const concluir = escolha => {
        const resultado = executarJogada(de, index, escolha);
        if (typeof aoJogar === "function") aoJogar(de, index, resultado);
    };

    // Peão chegando na última fileira: abre a janela para escolher a peça
    if ((pecaSelecionada === "♙" && index < 8) || (pecaSelecionada === "♟" && index >= 56)) {
        abrirEscolhaPromocao(obterCorDaPeca(pecaSelecionada), escolha => {
            if (escolha) {
                concluir(escolha);
            } else {
                limparSelecao();
                criarTabuleiro();
            }
        });
        return;
    }

    concluir();
}

// Confere se uma jogada que veio de fora (amigo ou computador) é legal na posição atual
function jogadaPermitida(de, para) {
    if (!Number.isInteger(de) || !Number.isInteger(para)) return false;
    if (de < 0 || de > 63 || para < 0 || para > 63) return false;
    const peca = pieces[de];
    if (peca === "" || obterCorDaPeca(peca) !== turnoAtual) return false;
    return movimentoValido(de, para, peca) && !jogadaDeixaReiEmXeque(de, para, peca);
}

// Faz a jogada no tabuleiro. Devolve a peça escolhida na promoção (se houve) e se acabou em xeque-mate
function executarJogada(de, para, escolhaPromocao) {
    const pecaSelecionada = pieces[de];
    let promocao = null;
    const capturou = pieces[para] !== "" || ehEnPassant(de, para, pecaSelecionada);
    const desamb = desambiguacao(de, para, pecaSelecionada);
    animacoesPendentes = [[de, para]];

    if (pecaSelecionada === "♔" && de === 60 && para === 62) {
        pieces[63] = "";
        pieces[61] = "♖";
        animacoesPendentes.push([63, 61]);
    } else if (pecaSelecionada === "♔" && de === 60 && para === 58) {
        pieces[56] = "";
        pieces[59] = "♖";
        animacoesPendentes.push([56, 59]);
    } else if (pecaSelecionada === "♚" && de === 4 && para === 6) {
        pieces[7] = "";
        pieces[5] = "♜";
        animacoesPendentes.push([7, 5]);
    } else if (pecaSelecionada === "♚" && de === 4 && para === 2) {
        pieces[0] = "";
        pieces[3] = "♜";
        animacoesPendentes.push([0, 3]);
    }

    if (ehEnPassant(de, para, pecaSelecionada)) {
        const toRow = Math.floor(para / 8);
        const toCol = para % 8;
        const capturedIndex = pecaSelecionada === "♙" ? (toRow + 1) * 8 + toCol : (toRow - 1) * 8 + toCol;
        pieces[capturedIndex] = "";
    }

    pieces[para] = pecaSelecionada;
    pieces[de] = "";

    if ((pecaSelecionada === "♙" && para < 8) || (pecaSelecionada === "♟" && para >= 56)) {
        promocao = promoverPeca(para, pecaSelecionada, escolhaPromocao);
    }

    ultimoMovimento = [de, para, pecaSelecionada];

    if (pecaSelecionada === "♔") {
        roqueBrancasCurto = false;
        roqueBrancasLongo = false;
    } else if (pecaSelecionada === "♚") {
        roquePretasCurto = false;
        roquePretasLongo = false;
    } else if (pecaSelecionada === "♖") {
        if (de === 56) roqueBrancasLongo = false;
        if (de === 63) roqueBrancasCurto = false;
    } else if (pecaSelecionada === "♜") {
        if (de === 0) roquePretasLongo = false;
        if (de === 7) roquePretasCurto = false;
    }

    // Torre capturada na casa de origem também tira o roque daquele lado
    if (para === 56) roqueBrancasLongo = false;
    if (para === 63) roqueBrancasCurto = false;
    if (para === 0) roquePretasLongo = false;
    if (para === 7) roquePretasCurto = false;

    const proximoTurno = turnoAtual === "W" ? "B" : "W";
    const mate = xequeMate(proximoTurno);
    const xeque = !mate && reiEstaEmXeque(proximoTurno);
    const afogado = !mate && !xeque && !movimentosLegais(proximoTurno);

    // Regra dos 50 lances: conta os meios-lances sem captura e sem movimento de peão
    const ehPeao = pecaSelecionada === "♙" || pecaSelecionada === "♟";
    meioLancesSemCapturaOuPeao = (capturou || ehPeao) ? 0 : meioLancesSemCapturaOuPeao + 1;

    // Registra a jogada ANTES de mudar o turno
    adicionarAoHistorico(de, para, pecaSelecionada, { capturou, promocao, desamb, sufixo: mate ? "#" : xeque ? "+" : "" });
    limparSelecao();

    const vencedor = mate ? turnoAtual : null;
    turnoAtual = proximoTurno;

    let motivoFim = null;
    if (mate) motivoFim = "mate";
    else if (afogado) motivoFim = "afogamento";
    else if (registrarPosicao() >= 3) motivoFim = "repeticao";
    else if (meioLancesSemCapturaOuPeao >= 100) motivoFim = "50lances";
    else if (materialInsuficiente()) motivoFim = "material";

    if (motivoFim) {
        partidaEncerrada = true;
        criarTabuleiro();
        // espera a peça terminar de deslizar antes de mostrar o resultado
        setTimeout(() => mostrarFimDeJogo(vencedor, motivoFim), DURACAO_MOVIMENTO + 250);
        return { promocao, fim: true };
    }

    if (xeque) {
        setTimeout(() => alert("XEQUE! O rei está em xeque!"), DURACAO_MOVIMENTO + 150);
    }

    criarTabuleiro();
    return { promocao, fim: false };
}

/* ---------- Regras de empate ---------- */

// Mesma posição = mesmas peças nas mesmas casas, mesma vez de jogar e mesmos direitos de roque e en passant
function chavePosicao() {
    let enPassant = "-";
    if (ultimoMovimento) {
        const [de, para, peca] = ultimoMovimento;
        if ((peca === "♙" || peca === "♟") && Math.abs(para - de) === 16) enPassant = String((de + para) / 2);
    }
    const roque = [roqueBrancasCurto, roqueBrancasLongo, roquePretasCurto, roquePretasLongo].map(r => r ? 1 : 0).join("");
    return pieces.map(p => p || ".").join("") + turnoAtual + roque + enPassant;
}

// Guarda a posição atual e devolve quantas vezes ela já apareceu
function registrarPosicao() {
    const chave = chavePosicao();
    contagemPosicoes[chave] = (contagemPosicoes[chave] || 0) + 1;
    return contagemPosicoes[chave];
}

// Sem peças suficientes para dar mate: só reis, rei + 1 bispo ou cavalo, ou bispos todos na mesma cor de casa
function materialInsuficiente() {
    const resto = [];
    pieces.forEach((p, i) => {
        if (p && p !== "♔" && p !== "♚") resto.push([p, i]);
    });
    if (resto.length === 0) return true;
    if (resto.length === 1 && ["♗", "♝", "♘", "♞"].includes(resto[0][0])) return true;
    if (resto.every(([p]) => p === "♗" || p === "♝")) {
        const corDaCasa = ([, i]) => (Math.floor(i / 8) + (i % 8)) % 2;
        return resto.every(b => corDaCasa(b) === corDaCasa(resto[0]));
    }
    return false;
}

// Desistência ou empate combinado: encerra a partida na hora
function encerrarPartida(vencedor, motivo) {
    if (partidaEncerrada) return;
    partidaEncerrada = true;
    limparSelecao();
    if (typeof aoEncerrarPartida === "function") aoEncerrarPartida();
    criarTabuleiro();
    mostrarFimDeJogo(vencedor, motivo);
}

/* ---------- Janela de pergunta (sim / não) ---------- */

const janelaPergunta = document.getElementById("janelaPergunta");
let responderPergunta = null;

function perguntar({ titulo, texto, sim, nao }) {
    // se já havia uma pergunta aberta, ela conta como "não"
    if (responderPergunta) fecharPergunta(false);

    document.getElementById("tituloPergunta").textContent = titulo;
    document.getElementById("textoPergunta").textContent = texto;
    document.getElementById("perguntaSim").textContent = sim;
    document.getElementById("perguntaNao").textContent = nao;
    janelaPergunta.hidden = false;
    perguntaAberta = true;
    document.getElementById("perguntaNao").focus();

    return new Promise(resolve => { responderPergunta = resolve; });
}

function fecharPergunta(resposta) {
    if (!janelaPergunta) return;
    janelaPergunta.hidden = true;
    perguntaAberta = false;
    const resolve = responderPergunta;
    responderPergunta = null;
    if (resolve) resolve(resposta);
}

document.getElementById("perguntaSim").addEventListener("click", () => fecharPergunta(true));
document.getElementById("perguntaNao").addEventListener("click", () => fecharPergunta(false));

/* ---------- Janela de promoção ---------- */

const janelaPromocao = document.getElementById("janelaPromocao");
const opcoesPromocao = document.getElementById("opcoesPromocao");
let aoEscolherPromocao = null;

function abrirEscolhaPromocao(cor, callback) {
    escolhendoPromocao = true;
    aoEscolherPromocao = callback;

    const pecas = cor === "W"
        ? [["D", "♕", "Dama"], ["T", "♖", "Torre"], ["B", "♗", "Bispo"], ["C", "♘", "Cavalo"]]
        : [["D", "♛", "Dama"], ["T", "♜", "Torre"], ["B", "♝", "Bispo"], ["C", "♞", "Cavalo"]];

    opcoesPromocao.innerHTML = "";
    pecas.forEach(([letra, simbolo, nome]) => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "opcao-promocao";
        botao.innerHTML = `<img src="${imagensPecas[simbolo]}" alt=""><span>${nome}</span>`;
        botao.addEventListener("click", () => fecharEscolhaPromocao(letra));
        opcoesPromocao.appendChild(botao);
    });

    janelaPromocao.hidden = false;
    opcoesPromocao.querySelector("button").focus();
}

function fecharEscolhaPromocao(letra) {
    janelaPromocao.hidden = true;
    escolhendoPromocao = false;
    const callback = aoEscolherPromocao;
    aoEscolherPromocao = null;
    if (callback) callback(letra || null);
}

document.getElementById("cancelarPromocao").addEventListener("click", () => fecharEscolhaPromocao(null));
janelaPromocao.addEventListener("click", e => {
    if (e.target === janelaPromocao) fecharEscolhaPromocao(null);
});

/* ---------- Fim da partida e salvar as jogadas ---------- */

const janelaFim = document.getElementById("janelaFim");
const botaoSalvarJogadas = document.getElementById("salvarJogadas");

function mostrarFimDeJogo(vencedor, motivo) {
    if (!partidaEncerrada) return; // alguém já começou outra partida

    let titulo, texto;
    if (vencedor) {
        resultadoPartida = vencedor === "W" ? "1-0" : "0-1";
        const cor = vencedor === "W" ? "Brancas" : "Pretas";
        const perdedor = vencedor === "W" ? "Pretas" : "Brancas";
        const venceuVoce = modoJogo !== "local" && vencedor === minhaCor;
        const adversario = modoJogo === "computador" ? "o computador" : "seu amigo";

        if (motivo === "desistencia") {
            resultadoTexto = `Vitória das ${cor} por desistência`;
            titulo = "Desistência";
            if (modoJogo === "local") texto = `As ${perdedor} desistiram. Vitória das ${cor}.`;
            else texto = venceuVoce ? `${adversario[0].toUpperCase() + adversario.slice(1)} desistiu. Você venceu!` : `Você desistiu. Vitória das ${cor}.`;
        } else {
            resultadoTexto = `Vitória das ${cor} por xeque-mate`;
            titulo = "Xeque-mate!";
            texto = venceuVoce ? `Você venceu de ${cor}.` : `Vitória das ${cor}.`;
        }
    } else {
        resultadoPartida = "1/2-1/2";
        titulo = "Empate";
        const empates = {
            afogamento: ["Empate por afogamento", "Afogamento: o rei não está em xeque, mas não há nenhuma jogada possível."],
            repeticao: ["Empate por repetição", "A mesma posição se repetiu 3 vezes."],
            "50lances": ["Empate pela regra dos 50 lances", "Foram 50 lances de cada lado sem nenhuma captura e sem mover peão."],
            material: ["Empate por material insuficiente", "Não sobrou peça suficiente para nenhum dos lados dar xeque-mate."],
            acordo: ["Empate por acordo", modoJogo === "computador" ? "O computador aceitou o empate." : "Os dois jogadores aceitaram o empate."]
        };
        [resultadoTexto, texto] = empates[motivo] || empates.afogamento;
    }

    const total = registroJogadas.length;
    texto += ` A partida teve ${Math.ceil(total / 2)} lance${Math.ceil(total / 2) === 1 ? "" : "s"}.`;

    document.getElementById("tituloFim").textContent = titulo;
    document.getElementById("textoFim").textContent = texto;
    janelaFim.hidden = false;
    document.getElementById("baixarTxt").focus();
    atualizarBotaoSalvar();
}

function fecharFimDeJogo() {
    if (janelaFim) janelaFim.hidden = true;
}

function atualizarBotaoSalvar() {
    if (botaoSalvarJogadas) botaoSalvarJogadas.hidden = !partidaEncerrada;
    const acoesJogo = document.getElementById("acoesJogo");
    if (acoesJogo) acoesJogo.hidden = partidaEncerrada;
}

function nomeNoPgn(cor) {
    if (modoJogo === "computador") return cor === minhaCor ? "Você" : "Stockfish 11 (nível 1)";
    if (modoJogo === "amigo") return cor === minhaCor ? "Você" : "Amigo";
    return cor === "W" ? "Brancas" : "Pretas";
}

// PGN: o formato padrão para guardar partidas de xadrez (jogadas com as letras em inglês)
function gerarPgn() {
    const agora = new Date();
    const dois = n => String(n).padStart(2, "0");
    const data = `${agora.getFullYear()}.${dois(agora.getMonth() + 1)}.${dois(agora.getDate())}`;

    const cabecalho = [
        ["Event", "Partida no Chess System"],
        ["Site", "https://joaopaulodantas.github.io/Chess-System/frontend/"],
        ["Date", data],
        ["White", nomeNoPgn("W")],
        ["Black", nomeNoPgn("B")],
        ["Result", resultadoPartida]
    ].map(([chave, valor]) => `[${chave} "${valor}"]`).join("\n");

    const lances = [];
    registroJogadas.forEach((j, i) => {
        if (i % 2 === 0) lances.push(`${i / 2 + 1}.`);
        lances.push(notacaoJogada(j, "en"));
    });
    lances.push(resultadoPartida);

    // quebra as linhas para ficarem com no máximo 80 caracteres, como pede o formato
    const linhas = [];
    let linha = "";
    lances.forEach(parte => {
        if (linha && (linha + " " + parte).length > 80) {
            linhas.push(linha);
            linha = parte;
        } else {
            linha = linha ? linha + " " + parte : parte;
        }
    });
    if (linha) linhas.push(linha);

    return `${cabecalho}\n\n${linhas.join("\n")}\n`;
}

// Texto simples em português, para abrir em qualquer bloco de notas
function gerarTexto() {
    const agora = new Date();
    const dois = n => String(n).padStart(2, "0");
    const data = `${dois(agora.getDate())}/${dois(agora.getMonth() + 1)}/${agora.getFullYear()} ${dois(agora.getHours())}:${dois(agora.getMinutes())}`;

    const linhas = [
        "Partida no Chess System",
        "https://joaopaulodantas.github.io/Chess-System/frontend/",
        "",
        `Data: ${data}`
    ];
    // no modo de 2 jogadores no mesmo aparelho não há nomes para mostrar
    if (modoJogo !== "local") {
        linhas.push(`Brancas: ${nomeNoPgn("W")}`, `Pretas: ${nomeNoPgn("B")}`);
    }
    linhas.push(`Resultado: ${resultadoTexto || "Partida em andamento"}`, "", "Jogadas:");

    for (let i = 0; i < registroJogadas.length; i += 2) {
        const branca = notacaoJogada(registroJogadas[i], "pt");
        const preta = registroJogadas[i + 1] ? notacaoJogada(registroJogadas[i + 1], "pt") : "";
        linhas.push(`${String(i / 2 + 1).padStart(3, " ")}. ${branca.padEnd(10, " ")}${preta}`.trimEnd());
    }

    linhas.push("", "Legenda: R = Rei, D = Dama, T = Torre, B = Bispo, C = Cavalo; x = captura, + = xeque, # = xeque-mate, O-O = roque.");
    return linhas.join("\r\n") + "\r\n";
}

function nomeDoArquivo(extensao) {
    const agora = new Date();
    const dois = n => String(n).padStart(2, "0");
    return `partida-xadrez-${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}-${dois(agora.getHours())}h${dois(agora.getMinutes())}.${extensao}`;
}

function baixarArquivo(conteudo, extensao, tipo) {
    const arquivo = new Blob([conteudo], { type: tipo });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(arquivo);
    link.download = nomeDoArquivo(extensao);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function copiarJogadas(botao) {
    const texto = gerarTexto();
    try {
        await navigator.clipboard.writeText(texto);
    } catch (e) {
        const area = document.createElement("textarea");
        area.value = texto;
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
    }
    const original = botao.textContent;
    botao.textContent = "Copiado!";
    setTimeout(() => { botao.textContent = original; }, 1500);
}

document.getElementById("baixarTxt").addEventListener("click", () => baixarArquivo(gerarTexto(), "txt", "text/plain;charset=utf-8"));
document.getElementById("baixarPgn").addEventListener("click", () => baixarArquivo(gerarPgn(), "pgn", "application/x-chess-pgn"));
document.getElementById("copiarJogadas").addEventListener("click", e => copiarJogadas(e.currentTarget));
document.getElementById("novaPartidaFim").addEventListener("click", () => restartButton.click());
document.getElementById("verTabuleiro").addEventListener("click", fecharFimDeJogo);
botaoSalvarJogadas.addEventListener("click", () => {
    janelaFim.hidden = false;
    document.getElementById("baixarTxt").focus();
});
janelaFim.addEventListener("click", e => {
    if (e.target === janelaFim) fecharFimDeJogo();
});

document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (perguntaAberta) fecharPergunta(false);
    else if (!janelaPromocao.hidden) fecharEscolhaPromocao(null);
    else if (!janelaFim.hidden) fecharFimDeJogo();
});

// Inicializa o jogo pela primeira vez
registrarPosicao();
criarTabuleiro();
