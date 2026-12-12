// Modos de jogo: dois jogadores no mesmo aparelho, amigo online por link e contra o computador.
// Usa variáveis e funções do main.js (pieces, turnoAtual, executarJogada...).

const PEERJS_URL = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";
const STOCKFISH_URL = "https://unpkg.com/stockfish@11.0.0/src/stockfish.asm.js";
const PREFIXO_SALA = "jpdantas-chess-";

// Stockfish 11 não tem a opção UCI_Elo; pela fórmula que ele usa nas versões novas,
// 1500 de rating corresponde ao nível 1 de 20
const NIVEL_COMPUTADOR = 1;

const botoesModo = document.querySelectorAll("[data-modo]");
const painelModo = document.getElementById("painelModo");
const statusModo = document.getElementById("statusModo");
const caixaLink = document.getElementById("caixaLink");
const linkSala = document.getElementById("linkSala");
const botaoCopiar = document.getElementById("copiarLink");
const escolhaCor = document.getElementById("escolhaCor");

let peer = null;
let conexao = null;
let amigoConectado = false;

let motor = null;
let motorPronto = false;
let computadorPensando = false;
let idPartida = 0; // descarta respostas do motor de uma partida que já acabou
let empatePendente = false; // ofereci empate ao amigo e ainda não houve resposta
let analiseEmpate = null;  // o computador está avaliando uma oferta de empate

/* ---------- Utilidades ---------- */

function carregarScript(url) {
    return new Promise((resolve, reject) => {
        const existente = document.querySelector(`script[src="${url}"]`);
        if (existente) {
            if (existente.dataset.carregado) resolve();
            else existente.addEventListener("load", resolve);
            return;
        }
        const s = document.createElement("script");
        s.src = url;
        s.onload = () => { s.dataset.carregado = "1"; resolve(); };
        s.onerror = () => reject(new Error("falha ao carregar " + url));
        document.head.appendChild(s);
    });
}

function mostrarStatus(texto) {
    statusModo.textContent = texto;
}

function nomeCor(cor) {
    return cor === "W" ? "Brancas" : "Pretas";
}

function gerarCodigo() {
    const letras = "abcdefghjkmnpqrstuvwxyz23456789";
    let codigo = "";
    for (let i = 0; i < 6; i++) codigo += letras[Math.floor(Math.random() * letras.length)];
    return codigo;
}

function marcarBotaoModo() {
    botoesModo.forEach(b => {
        const ativo = b.dataset.modo === modoJogo;
        b.classList.toggle("ativo", ativo);
        b.setAttribute("aria-pressed", ativo ? "true" : "false");
    });
    painelModo.hidden = modoJogo === "local";
    escolhaCor.hidden = modoJogo !== "computador";
    escolhaCor.querySelectorAll("[data-cor]").forEach(b => {
        b.classList.toggle("ativo", b.dataset.cor === minhaCor);
    });
    if (modoJogo !== "amigo") caixaLink.hidden = true;
}

/* ---------- Ganchos chamados pelo main.js ---------- */

function podeJogar() {
    if (modoJogo === "local") return true;

    if (modoJogo === "amigo") {
        if (!amigoConectado) {
            mostrarStatus("Espere seu amigo entrar na sala para começar.");
            return false;
        }
        if (turnoAtual !== minhaCor) {
            mostrarStatus("Calma, é a vez do seu amigo.");
            return false;
        }
        return true;
    }

    if (modoJogo === "computador") {
        if (computadorPensando || turnoAtual !== minhaCor) return false;
        return true;
    }
    return true;
}

function aoJogar(de, para, resultado) {
    if (modoJogo === "amigo" && conexao && amigoConectado) {
        conexao.send({ tipo: "jogada", de, para, promocao: resultado.promocao });
    }
    if (modoJogo === "computador" && !resultado.fim) {
        pedirJogadaComputador();
    }
}

function aoReiniciarPeloBotao() {
    if (modoJogo === "amigo" && conexao && amigoConectado) {
        conexao.send({ tipo: "reiniciar" });
    }
}

function aoNovoJogo() {
    empatePendente = false;
    analiseEmpate = null;
    atualizarBotaoEmpate();
    if (modoJogo === "computador") {
        idPartida++;
        computadorPensando = false;
        if (motor && motorPronto) motor.postMessage("ucinewgame");
        if (turnoAtual !== minhaCor) pedirJogadaComputador();
    }
}

function aoAtualizarTabuleiro() {
    if (modoJogo === "amigo" && amigoConectado) {
        mostrarStatus(turnoAtual === minhaCor
            ? `Sua vez (você joga de ${nomeCor(minhaCor)}).`
            : "Vez do seu amigo...");
    }
    if (modoJogo === "computador" && motorPronto) {
        mostrarStatus(turnoAtual === minhaCor
            ? `Sua vez (você joga de ${nomeCor(minhaCor)}).`
            : "O computador está pensando...");
    }
}

/* ---------- Trocar de modo ---------- */

function sairDoModoAtual() {
    if (conexao) { try { conexao.close(); } catch (e) {} }
    if (peer) { try { peer.destroy(); } catch (e) {} }
    conexao = null;
    peer = null;
    amigoConectado = false;
    computadorPensando = false;
    idPartida++;
    if (motor && motorPronto) motor.postMessage("stop");

    // tira o ?sala= da barra de endereço
    if (location.search) history.replaceState(null, "", location.pathname);
}

function escolherModo(modo) {
    sairDoModoAtual();
    modoJogo = modo;
    minhaCor = "W";
    marcarBotaoModo();

    if (modo === "amigo") criarSala();
    if (modo === "computador") iniciarComputador();
    reiniciarJogo();
}

botoesModo.forEach(b => b.addEventListener("click", () => {
    if (b.dataset.modo === modoJogo) return;
    escolherModo(b.dataset.modo);
}));

/* ---------- Amigo online (PeerJS: conexão direta entre os dois navegadores) ---------- */

function prepararConexao(conn) {
    conexao = conn;

    conn.on("open", () => {
        amigoConectado = true;
        reiniciarJogo();
    });

    conn.on("data", msg => {
        if (!msg || typeof msg !== "object") return;

        if (msg.tipo === "jogada") {
            if (partidaEncerrada || turnoAtual === minhaCor || !jogadaPermitida(msg.de, msg.para)) return;
            const promo = ["D", "T", "B", "C"].includes(msg.promocao) ? msg.promocao : undefined;
            executarJogada(msg.de, msg.para, promo);
        }

        if (msg.tipo === "reiniciar") {
            reiniciarJogo();
        }

        if (msg.tipo === "desistir" && !partidaEncerrada) {
            encerrarPartida(minhaCor, "desistencia");
        }

        if (msg.tipo === "empate-oferta" && !partidaEncerrada) {
            responderOfertaDoAmigo();
        }

        if (msg.tipo === "empate-resposta" && empatePendente) {
            empatePendente = false;
            atualizarBotaoEmpate();
            if (msg.aceito === true && !partidaEncerrada) {
                encerrarPartida(null, "acordo");
            } else {
                mostrarStatus("Seu amigo recusou o empate. A partida continua.");
            }
        }
    });

    conn.on("close", () => {
        if (conexao !== conn) return;
        amigoConectado = false;
        mostrarStatus("Seu amigo saiu da partida.");
    });
}

async function criarSala(tentativa = 1) {
    mostrarStatus("Criando a sala...");
    try {
        await carregarScript(PEERJS_URL);
    } catch (e) {
        mostrarStatus("Não consegui carregar o modo online. Verifique sua internet.");
        return;
    }
    if (modoJogo !== "amigo") return;

    const codigo = gerarCodigo();
    minhaCor = "W";
    peer = new Peer(PREFIXO_SALA + codigo);

    peer.on("open", () => {
        linkSala.value = `${location.origin}${location.pathname}?sala=${codigo}`;
        caixaLink.hidden = false;
        mostrarStatus("Envie o link para seu amigo. Você joga de Brancas.");
    });

    peer.on("connection", conn => {
        // A sala é só para duas pessoas
        if (conexao && amigoConectado) {
            conn.on("open", () => conn.close());
            return;
        }
        caixaLink.hidden = true;
        prepararConexao(conn);
    });

    peer.on("error", err => {
        if (err.type === "unavailable-id" && tentativa < 3) {
            peer.destroy();
            criarSala(tentativa + 1);
            return;
        }
        mostrarStatus("Erro na conexão online. Tente de novo em instantes.");
    });
}

async function entrarNaSala(codigo) {
    modoJogo = "amigo";
    minhaCor = "B";
    marcarBotaoModo();
    criarTabuleiro();
    mostrarStatus("Entrando na sala...");

    try {
        await carregarScript(PEERJS_URL);
    } catch (e) {
        mostrarStatus("Não consegui carregar o modo online. Verifique sua internet.");
        return;
    }

    peer = new Peer();
    peer.on("open", () => {
        prepararConexao(peer.connect(PREFIXO_SALA + codigo, { reliable: true }));
    });
    peer.on("error", err => {
        if (err.type === "peer-unavailable") {
            mostrarStatus("Sala não encontrada. Peça um link novo para seu amigo.");
        } else {
            mostrarStatus("Erro na conexão online. Tente abrir o link de novo.");
        }
    });
}

botaoCopiar.addEventListener("click", async () => {
    const link = linkSala.value;
    if (navigator.share && matchMedia("(hover: none)").matches) {
        try { await navigator.share({ title: "Chess System", text: "Bora jogar xadrez?", url: link }); return; } catch (e) {}
    }
    try {
        await navigator.clipboard.writeText(link);
    } catch (e) {
        linkSala.select();
        document.execCommand("copy");
    }
    botaoCopiar.textContent = "Copiado!";
    setTimeout(() => { botaoCopiar.textContent = "Copiar"; }, 1500);
});

/* ---------- Contra o computador (Stockfish rodando no navegador) ---------- */

function iniciarComputador() {
    if (motorPronto) {
        mostrarStatus("Computador pronto.");
        return;
    }
    mostrarStatus("Carregando o computador...");
    if (motor) return;

    // Worker criado a partir de um blob para poder usar o arquivo do CDN
    const codigo = `importScripts("${STOCKFISH_URL}");`;
    motor = new Worker(URL.createObjectURL(new Blob([codigo], { type: "application/javascript" })));

    motor.onmessage = e => {
        const linha = String(e.data);

        if (linha === "readyok" && !motorPronto) {
            motorPronto = true;
            if (modoJogo === "computador") {
                criarTabuleiro();
                if (turnoAtual !== minhaCor) pedirJogadaComputador();
            }
        }

        if (analiseEmpate) {
            const nota = linha.match(/^info .*score (cp|mate) (-?\d+)/);
            if (nota) analiseEmpate.nota = nota;
            if (linha.startsWith("bestmove")) decidirEmpate();
            return;
        }

        if (linha.startsWith("bestmove")) receberJogadaComputador(linha);
    };

    motor.onerror = () => {
        motor = null;
        mostrarStatus("Não consegui carregar o computador. Verifique sua internet.");
    };

    motor.postMessage("uci");
    motor.postMessage(`setoption name Skill Level value ${NIVEL_COMPUTADOR}`);
    motor.postMessage("isready");
}

// Converte a posição para FEN, o formato que o Stockfish entende
function posicaoEmFen() {
    const letra = {
        "♙": "P", "♖": "R", "♘": "N", "♗": "B", "♕": "Q", "♔": "K",
        "♟": "p", "♜": "r", "♞": "n", "♝": "b", "♛": "q", "♚": "k"
    };

    const linhas = [];
    for (let row = 0; row < 8; row++) {
        let linha = "";
        let vazias = 0;
        for (let col = 0; col < 8; col++) {
            const peca = pieces[row * 8 + col];
            if (peca === "") { vazias++; continue; }
            if (vazias) { linha += vazias; vazias = 0; }
            linha += letra[peca];
        }
        if (vazias) linha += vazias;
        linhas.push(linha);
    }

    let roque = "";
    if (roqueBrancasCurto && pieces[60] === "♔" && pieces[63] === "♖") roque += "K";
    if (roqueBrancasLongo && pieces[60] === "♔" && pieces[56] === "♖") roque += "Q";
    if (roquePretasCurto && pieces[4] === "♚" && pieces[7] === "♜") roque += "k";
    if (roquePretasLongo && pieces[4] === "♚" && pieces[0] === "♜") roque += "q";

    let enPassant = "-";
    if (ultimoMovimento) {
        const [de, para, peca] = ultimoMovimento;
        if ((peca === "♙" || peca === "♟") && Math.abs(para - de) === 16) {
            enPassant = nomeCasa((de + para) / 2);
        }
    }

    return `${linhas.join("/")} ${turnoAtual === "W" ? "w" : "b"} ${roque || "-"} ${enPassant} ${meioLancesSemCapturaOuPeao} ${contadorJogadas}`;
}

function nomeCasa(index) {
    return "abcdefgh"[index % 8] + (8 - Math.floor(index / 8));
}

function indiceCasa(nome) {
    const col = "abcdefgh".indexOf(nome[0]);
    const linha = Number(nome[1]);
    if (col < 0 || !(linha >= 1 && linha <= 8)) return -1;
    return (8 - linha) * 8 + col;
}

function pedirJogadaComputador() {
    if (!motorPronto || modoJogo !== "computador" || turnoAtual === minhaCor) return;
    computadorPensando = true;
    aoAtualizarTabuleiro();
    motor.postMessage(`position fen ${posicaoEmFen()}`);
    motor.postMessage("go depth 10 movetime 1200");
    motor.idPedido = idPartida;
}

function receberJogadaComputador(linha) {
    if (motor.idPedido !== idPartida || modoJogo !== "computador") return;
    computadorPensando = false;

    const jogada = linha.split(" ")[1];
    if (!jogada || jogada === "(none)") {
        mostrarStatus("Fim de jogo: não há jogadas possíveis (empate por afogamento).");
        return;
    }

    const de = indiceCasa(jogada.slice(0, 2));
    const para = indiceCasa(jogada.slice(2, 4));
    const promo = { q: "D", r: "T", b: "B", n: "C" }[jogada[4]];

    if (!jogadaPermitida(de, para)) {
        mostrarStatus("O computador se perdeu nessa posição. Reinicie o jogo.");
        return;
    }

    // Pequena pausa para a jogada não aparecer "do nada"
    const pedido = idPartida;
    setTimeout(() => {
        if (pedido !== idPartida || modoJogo !== "computador") return;
        executarJogada(de, para, promo);
    }, 300);
}

escolhaCor.querySelectorAll("[data-cor]").forEach(b => b.addEventListener("click", () => {
    if (b.dataset.cor === minhaCor) return;
    minhaCor = b.dataset.cor;
    marcarBotaoModo();
    reiniciarJogo();
}));

/* ---------- Desistir e oferecer empate ---------- */

const botaoEmpate = document.getElementById("oferecerEmpate");
const botaoDesistir = document.getElementById("desistir");

function nomeDaCor(cor) {
    return cor === "W" ? "Brancas" : "Pretas";
}

function atualizarBotaoEmpate() {
    const aguardando = empatePendente || !!analiseEmpate;
    botaoEmpate.disabled = aguardando;
    botaoEmpate.textContent = aguardando ? "Empate oferecido..." : "Oferecer empate";
}

// Chamado pelo main.js quando a partida termina por desistência ou acordo
function aoEncerrarPartida() {
    idPartida++; // descarta uma jogada do computador que ainda estava a caminho
    computadorPensando = false;
    analiseEmpate = null;
    empatePendente = false;
    atualizarBotaoEmpate();
    if (motor && motorPronto) motor.postMessage("stop");
}

function podeUsarAcoes() {
    if (partidaEncerrada || escolhendoPromocao || perguntaAberta) return false;
    if (modoJogo === "amigo" && !amigoConectado) {
        mostrarStatus("Espere seu amigo entrar na sala.");
        return false;
    }
    return true;
}

botaoDesistir.addEventListener("click", async () => {
    if (!podeUsarAcoes()) return;

    // No mesmo aparelho, desiste quem está na vez
    const quem = modoJogo === "local" ? turnoAtual : minhaCor;
    const outro = quem === "W" ? "B" : "W";
    const texto = modoJogo === "local"
        ? `As ${nomeDaCor(quem)} desistem e a vitória fica com as ${nomeDaCor(outro)}.`
        : `A vitória vai para ${modoJogo === "computador" ? "o computador" : "seu amigo"}.`;

    const confirmou = await perguntar({
        titulo: "Desistir da partida?",
        texto,
        sim: "Desistir",
        nao: "Continuar"
    });
    if (!confirmou || partidaEncerrada) return;

    if (modoJogo === "amigo" && conexao && amigoConectado) conexao.send({ tipo: "desistir" });
    encerrarPartida(outro, "desistencia");
});

botaoEmpate.addEventListener("click", async () => {
    if (!podeUsarAcoes()) return;

    if (modoJogo === "local") {
        const quem = turnoAtual;
        const outro = quem === "W" ? "B" : "W";
        const aceitou = await perguntar({
            titulo: "Oferta de empate",
            texto: `As ${nomeDaCor(quem)} oferecem empate. As ${nomeDaCor(outro)} aceitam?`,
            sim: "Aceitar empate",
            nao: "Recusar"
        });
        if (aceitou && !partidaEncerrada) encerrarPartida(null, "acordo");
        return;
    }

    if (modoJogo === "amigo") {
        if (empatePendente) return;
        empatePendente = true;
        atualizarBotaoEmpate();
        conexao.send({ tipo: "empate-oferta" });
        mostrarStatus("Você ofereceu empate. Esperando a resposta do seu amigo...");
        return;
    }

    if (modoJogo === "computador") {
        if (!motorPronto) {
            mostrarStatus("O computador ainda está carregando.");
            return;
        }
        if (computadorPensando || turnoAtual !== minhaCor) {
            mostrarStatus("Espere o computador fazer a jogada dele.");
            return;
        }
        avaliarEmpate();
    }
});

async function responderOfertaDoAmigo() {
    const aceitou = await perguntar({
        titulo: "Seu amigo ofereceu empate",
        texto: "Você aceita encerrar a partida empatada?",
        sim: "Aceitar empate",
        nao: "Recusar"
    });
    const valeu = aceitou && !partidaEncerrada;
    if (conexao && amigoConectado) conexao.send({ tipo: "empate-resposta", aceito: valeu });
    if (valeu) encerrarPartida(null, "acordo");
}

// O computador analisa a posição e só aceita o empate se não estiver ganhando
function avaliarEmpate() {
    analiseEmpate = { pedido: idPartida, nota: null };
    computadorPensando = true; // trava o tabuleiro enquanto ele pensa
    atualizarBotaoEmpate();
    mostrarStatus("O computador está pensando na sua proposta de empate...");
    motor.postMessage(`position fen ${posicaoEmFen()}`);
    motor.postMessage("go depth 12 movetime 1500");
}

function decidirEmpate() {
    const analise = analiseEmpate;
    analiseEmpate = null;
    computadorPensando = false;
    atualizarBotaoEmpate();
    if (!analise || analise.pedido !== idPartida || modoJogo !== "computador" || partidaEncerrada) return;

    // A nota vem do ponto de vista de quem joga agora (você); para o computador, é o contrário.
    // cp = centésimos de peão: +100 é como ter um peão a mais.
    let notaDoComputador = 0;
    if (analise.nota) {
        const valor = Number(analise.nota[2]);
        notaDoComputador = analise.nota[1] === "mate"
            ? (valor > 0 ? -10000 : 10000)
            : -valor;
    }

    // Aceita se estiver perdendo feio (3 peões ou mais) a qualquer momento;
    // se estiver um peão atrás, só depois do lance 15; com tudo igual, só depois do lance 30
    // Com 1 ponto de material a mais (o "+1" da faixa do jogador), ele nunca aceita, seja qual for a análise
    const corComputador = minhaCor === "W" ? "B" : "W";
    const vantagemMaterial = materialDe(corComputador) - materialDe(minhaCor);
    const lances = Math.ceil(registroJogadas.length / 2);
    const aceita = vantagemMaterial < 1 && (
        notaDoComputador <= -300
        || (lances >= 15 && notaDoComputador <= -100)
        || (lances >= 30 && notaDoComputador <= 30)
    );

    if (aceita) {
        encerrarPartida(null, "acordo");
    } else {
        mostrarStatus("O computador recusou o empate e quer continuar jogando.");
    }
}

/* ---------- Início: abriu um link de sala? ---------- */

const salaDoLink = new URLSearchParams(location.search).get("sala");
if (salaDoLink && /^[a-z0-9]{4,12}$/.test(salaDoLink)) {
    entrarNaSala(salaDoLink);
} else {
    marcarBotaoModo();
}
