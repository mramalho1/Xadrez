const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// Estado da sala única
const room = {
    w: null,
    b: null
};

io.on('connection', (socket) => {
    // Envia disponibilidade atual assim que o usuário abre a página
    socket.emit('roomAvailability', {
        wTaken: !!room.w,
        bTaken: !!room.b
    });

    // Jogador escolhe a cor e entra na partida
    socket.on('joinGame', (desiredRole) => {
        let assignedRole = 'spectator';

        if (desiredRole === 'w' && !room.w) {
            room.w = socket.id;
            assignedRole = 'w';
        } else if (desiredRole === 'b' && !room.b) {
            room.b = socket.id;
            assignedRole = 'b';
        }

        socket.emit('joinedSuccess', assignedRole);

        // Atualiza status na tela de jogo e no lobby de quem ainda está escolhendo
        io.emit('playersStatus', { w: !!room.w, b: !!room.b });
        io.emit('roomAvailability', { wTaken: !!room.w, bTaken: !!room.b });
    });

    // Retransmite o movimento para todos os outros conectados
    socket.on('move', (moveData) => {
        socket.broadcast.emit('move', moveData);
    });

    // Reinicia a partida para todos
    socket.on('resetGame', () => {
        io.emit('resetGame');
    });

    // Libera a vaga quando o jogador sai ou fecha a aba
    socket.on('disconnect', () => {
        if (room.w === socket.id) room.w = null;
        if (room.b === socket.id) room.b = null;

        io.emit('playersStatus', { w: !!room.w, b: !!room.b });
        io.emit('roomAvailability', { wTaken: !!room.w, bTaken: !!room.b });
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});