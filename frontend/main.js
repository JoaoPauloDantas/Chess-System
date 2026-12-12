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

    let escolha = escolhaPronta;
    if (!escolha) {
        const resposta = prompt("Promoção do peão! Escolha: Dama (D), Torre (T), Bispo (B) ou Cavalo (C)");
        escolha = (resposta || "D").trim().toUpperCase();
    }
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

    for (let pos = 0; pos < 64; pos++) {
            const index = invertido ? 63 - pos : pos;
            const row = Math.floor(index / 8);
            const col = index % 8;
            const square = document.createElement("div");
            square.classList.add("square");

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

    if (typeof aoAtualizarTabuleiro === "function") aoAtualizarTabuleiro();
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

function adicionarAoHistorico(fromIndex, toIndex, peca) {
    if (!moveHistoryContainer) return;
    
    const colunas = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const paraCasa = colunas[toIndex % 8] + (8 - Math.floor(toIndex / 8));
    
    let prefixo = "";
    if (["♖", "♜"].includes(peca)) prefixo = "T";
    if (["♘", "♞"].includes(peca)) prefixo = "C";
    if (["♗", "♝"].includes(peca)) prefixo = "B";
    if (["♕", "♛"].includes(peca)) prefixo = "D";
    if (["♔", "♚"].includes(peca)) prefixo = "R";

    const textoJogada = `${prefixo}${paraCasa}`;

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

    const resultado = executarJogada(de, index);
    if (typeof aoJogar === "function") aoJogar(de, index, resultado);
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

    if (pecaSelecionada === "♔" && de === 60 && para === 62) {
        pieces[63] = "";
        pieces[61] = "♖";
    } else if (pecaSelecionada === "♔" && de === 60 && para === 58) {
        pieces[56] = "";
        pieces[59] = "♖";
    } else if (pecaSelecionada === "♚" && de === 4 && para === 6) {
        pieces[7] = "";
        pieces[5] = "♜";
    } else if (pecaSelecionada === "♚" && de === 4 && para === 2) {
        pieces[0] = "";
        pieces[3] = "♜";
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

    // Registra a jogada ANTES de mudar o turno
    adicionarAoHistorico(de, para, pecaSelecionada);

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
    limparSelecao();

    if (xequeMate(proximoTurno)) {
        criarTabuleiro();
        setTimeout(() => {
            alert("XEQUE-MATE! Vitória das " + (turnoAtual === "W" ? "Brancas" : "Pretas") + "!");
            reiniciarJogo();
        }, 100);
        return { promocao, fim: true };
    }

    if (reiEstaEmXeque(proximoTurno)) {
        setTimeout(() => alert("XEQUE! O rei está em xeque!"), 100);
    }

    turnoAtual = proximoTurno;
    criarTabuleiro();
    return { promocao, fim: false };
}

// Inicializa o jogo pela primeira vez
criarTabuleiro();
