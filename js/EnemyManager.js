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
        const enemy = this.scene.add.container(x, y);

        const z_body = this.scene.add.image(0, 0, 'z_body');
        const bodyH = z_body.displayHeight;

        const z_head = this.scene.add.image(0, 0, 'z_head');
        z_head.y = -bodyH / 2 - z_head.displayHeight / 2 + 4;

        const z_arm_image = this.scene.add.image(0, 0, 'z_arm').setOrigin(0.5, 0.1);
        const z_arm = this.scene.add.container(0, -bodyH / 2 + 4, [z_arm_image]);

        const z_leg = this.scene.add.image(0, 0, 'z_leg').setOrigin(0.5, 0);
        z_leg.y = bodyH / 2 - 4;

        enemy.add([z_leg, z_body, z_head, z_arm]);

        // Ajuste de Escala Global do Personagem (~64px altura)
        const scaleFactor = 64 / (z_head.displayHeight + bodyH + z_leg.displayHeight - 8);
        enemy.setScale(scaleFactor);
        enemy.baseScale = scaleFactor;

        this.enemiesGroup.add(enemy);

        this.scene.physics.add.existing(enemy);
        enemy.body.setSize(24 / enemy.baseScale, 48 / enemy.baseScale);
        // Offset is now dynamic in update()
        enemy.body.setCollideWorldBounds(true);
        enemy.body.setGravityY(400); // Igual o player

        // Zumbis tomam knockback menor e quicam um micro nada
        enemy.body.setBounce(0.1);

        enemy.speed = Phaser.Math.Between(40, 70); // Velocidades aleatórias 

        enemy.z_leg = z_leg;
        enemy.z_arm = z_arm;

        enemy.walkTweenLeg = this.scene.tweens.add({
            targets: z_leg,
            angle: { from: -15, to: 15 },
            duration: Phaser.Math.Between(250, 350),
            yoyo: true,
            repeat: -1
        });

        enemy.walkTweenLeg.pause();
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
        let moving = false;
        if (Math.abs(distToPlayerX) > 5) {
            const direction = Math.sign(distToPlayerX);
            enemy.body.setVelocityX(enemy.speed * direction);
            enemy.scaleX = direction * -enemy.baseScale; // Inverte logicamente de multiplicador (Moonwalk Fix)
            moving = true;
        } else {
            enemy.body.setVelocityX(0);
        }

        // Hitbox dinâmico
        if (enemy.scaleX < 0) { // facing right 
            enemy.body.setOffset(12 / enemy.baseScale, -24 / enemy.baseScale);
        } else {
            enemy.body.setOffset(-12 / enemy.baseScale, -24 / enemy.baseScale);
        }

        // Inteligência básica de pulo
        const isGrounded = enemy.body.onFloor() || enemy.body.touching.down;

        if (moving && isGrounded) {
            if (enemy.walkTweenLeg && enemy.walkTweenLeg.isPaused()) {
                enemy.walkTweenLeg.resume();
            }
            if (enemy.z_leg && enemy.z_arm) {
                enemy.z_arm.angle = -enemy.z_leg.angle; // Movimento Braço x Perna Sincronizados Opostos
            }
        } else {
            if (enemy.walkTweenLeg && !enemy.walkTweenLeg.isPaused()) {
                enemy.walkTweenLeg.pause();
            }
            if (enemy.z_leg) enemy.z_leg.angle = 0;
            if (enemy.z_arm) enemy.z_arm.angle = 0;
        }

        // Se bateu de cara numa parede e tá no chão, pula pra tentar subir
        // Trazendo um delay simples pra ele não pular num frame minúsculo q encostar
        // O Phaser dá `blocked.left/right` se ele estiver batendo no tilemap
        if (isGrounded && Math.abs(enemy.body.velocity.x) < 5 && Math.abs(distToPlayerX) > 10) {
            // Tá empacado numa parede e tentando ir na direcao X
            enemy.body.setVelocityY(-350);
        }
    }
}
