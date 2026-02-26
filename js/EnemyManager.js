import { BLOCK_SIZE } from './World.js';

export class EnemyManager {
    constructor(scene, world, player, timeManager) {
        this.scene = scene;
        this.world = world;
        this.player = player;
        this.timeManager = timeManager;

        this.enemiesGroup = this.scene.physics.add.group();

        this.spawnTimer = 0;
        this.baseSpawnRateMs = 5000; // Tenta spawnar a cada 5 segundos inicialmente
    }

    update(delta) {
        // AI Logic for existing enemies
        this.enemiesGroup.getChildren().forEach(enemy => {
            this.updateEnemyAI(enemy);
        });

        // Spawn logic
        if (this.timeManager.isNight()) {
            this.spawnTimer += delta;

            // Dificuldade: Diminui o tempo de spawn e aumenta limite baseado nas noites sobrevidas
            const currentNight = Math.max(1, this.timeManager.nightCounter);
            // Máximo de monstros ativos escala com a noite (ex: Noite 1 = 3 monstros, Noite 2 = 5...)
            const maxMonsters = 2 + (currentNight * 1);

            // Taxa de spawn cai 10% a cada noite para ficar mais rápido (limite de 1s)
            const currentSpawnRate = Math.max(1000, this.baseSpawnRateMs * Math.pow(0.9, currentNight - 1));

            if (this.spawnTimer >= currentSpawnRate) {
                this.spawnTimer = 0;

                if (this.enemiesGroup.countActive() < maxMonsters) {
                    this.trySpawnEnemy();
                }
            }
        } else {
            this.spawnTimer = 0; // Reset timer under sunlight
            // Opcional: queimar zumbis no sol? Por enquanto deixamos eles vivos se sobrarem.
        }
    }

    trySpawnEnemy() {
        const cam = this.scene.cameras.main;
        const camScrollX = cam.scrollX;
        // Escolhe um lado aleatório fora do scrollX atual +/- meia tela extra
        const leftSide = Phaser.Math.Between(0, 1) === 0;

        // Câmera tem width 800. Fora da tela esquerda é camScrollX - 100.
        // Fora da tela direita é camScrollX + 800 + 100.
        let spawnX;
        if (leftSide) {
            spawnX = camScrollX - Phaser.Math.Between(100, 300);
        } else {
            spawnX = camScrollX + 800 + Phaser.Math.Between(100, 300);
        }

        // Não spawnar fora dos limites absolutos do grid/mundo
        // Assumindo que o grid base tem largura gerada, vamos limitar bruscamente para segurança
        // O mundo não tem physics bounds estritos pros lados na current config, mas vamos tentar manter perto do gerado
        const maxValidX = this.world.grid[0].length * BLOCK_SIZE;
        if (spawnX < 0) spawnX = 50;
        if (spawnX > maxValidX) spawnX = maxValidX - 50;

        const tileX = Math.floor(spawnX / BLOCK_SIZE);

        let surfaceTileY = -1;
        // Search from top down for the first non-empty block
        for (let y = 0; y < this.world.grid.length; y++) {
            if (this.world.grid[y] && this.world.grid[y][tileX] !== 0) { // 0 = EMPTY
                surfaceTileY = y;
                break;
            }
        }

        if (surfaceTileY !== -1) {
            // Spawn inimigo 2 blocos acima do chão
            const spawnY = (surfaceTileY - 2) * BLOCK_SIZE;
            this.spawnEnemy(spawnX, spawnY);
        }
    }

    spawnEnemy(x, y) {
        // Monstro retangular (zumbi roxo/vermelho)
        const enemy = this.scene.add.rectangle(x, y, 24, 48, 0x800080);
        this.enemiesGroup.add(enemy);

        this.scene.physics.add.existing(enemy);
        enemy.body.setCollideWorldBounds(true);
        enemy.body.setGravityY(400); // Igual o player

        // Zumbis tomam knockback menor e quicam um micro nada
        enemy.body.setBounce(0.1);

        enemy.speed = Phaser.Math.Between(40, 70); // Velocidades aleatórias 
    }

    updateEnemyAI(enemy) {
        if (!enemy.body) return;

        const pSprite = this.player.sprite;
        const distToPlayerX = pSprite.x - enemy.x;

        // Se está caindo no abismo, morre
        if (enemy.y > this.scene.physics.world.bounds.height) {
            enemy.destroy();
            return;
        }

        // Mover para o jogador
        // 5 pixels de "deadzone" pra não ficar tremendo ao chegar no pixel exato
        if (Math.abs(distToPlayerX) > 5) {
            const direction = Math.sign(distToPlayerX);
            enemy.body.setVelocityX(enemy.speed * direction);
        } else {
            enemy.body.setVelocityX(0);
        }

        // Inteligência básica de pulo
        const isGrounded = enemy.body.onFloor() || enemy.body.touching.down;

        // Se bateu de cara numa parede e tá no chão, pula pra tentar subir
        // Trazendo um delay simples pra ele não pular num frame minúsculo q encostar
        // O Phaser dá `blocked.left/right` se ele estiver batendo no tilemap
        if (isGrounded && Math.abs(enemy.body.velocity.x) < 5 && Math.abs(distToPlayerX) > 10) {
            // Tá empacado numa parede e tentando ir na direcao X
            enemy.body.setVelocityY(-350);
        }
    }
}
