import { World, BLOCK_SIZE, BLOCK_TYPES, BLOCK_PLACEABLE, WORLD_COLS, WORLD_ROWS } from './World.js';
import { Player } from './Player.js';
import { Inventory } from './Inventory.js';
import { TimeManager } from './TimeManager.js';
import { EnemyManager } from './EnemyManager.js';

// Configuração base do jogo usando Phaser 3
const config = {
    type: Phaser.AUTO, // Usa WebGL se disponível, caso contrário Canvas
    width: 800,
    height: 600,
    parent: 'game-container', // ID da div no HTML
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 600 }, // Gravidade puxando para baixo
            debug: false // Desativado debug para ver os gráficos mais limpamente
        }
    },
    scene: {
        preload: preload,
        create: create,
        update: update
    }
};

const game = new Phaser.Game(config);

let world;
let player;
let inventory;
let timeManager;
let enemyManager;

function preload() {
    this.load.image('dirt', './assets/Tiles/dirt.png');
    this.load.image('stone', './assets/Tiles/stone.png');
    this.load.image('trunk', './assets/Tiles/trunk_mid.png');
    this.load.image('leaves', './assets/Tiles/leaves.png');
    this.load.image('wood', './assets/Tiles/wood.png');
    this.load.image('dirt_grass', './assets/Tiles/dirt_grass.png');
    this.load.image('sun', './assets/Other/sun.png');
    this.load.image('moon', './assets/Other/moon.png');

    this.load.image('sword_stone', './assets/Items/sword_silver.png');
    this.load.image('apple', './assets/Items/apple.png');

    this.load.image('p_head', './assets/Characters/Player male/male_head.png');
    this.load.image('p_body', './assets/Characters/Player male/male_body.png');
    this.load.image('p_arm', './assets/Characters/Player male/male_arm.png');
    this.load.image('p_leg', './assets/Characters/Player male/male_leg.png');

    this.load.image('z_head', './assets/Characters/Zombie/zombie_head.png');
    this.load.image('z_body', './assets/Characters/Zombie/zombie_body.png');
    this.load.image('z_arm', './assets/Characters/Zombie/zombie_arm.png');
    this.load.image('z_leg', './assets/Characters/Zombie/zombie_leg.png');
}

function create() {
    world = new World(this);

    // Jogador nasce no meio x superficial (A nova superfície está em Y: 60)
    player = new Player(this, (WORLD_COLS * BLOCK_SIZE) / 2, 58 * BLOCK_SIZE);

    inventory = new Inventory(this);
    timeManager = new TimeManager(this, inventory);
    enemyManager = new EnemyManager(this, world, player, timeManager);

    // Expandir os limites do Mundo Físico e da Câmera
    this.physics.world.setBounds(0, 0, WORLD_COLS * BLOCK_SIZE, WORLD_ROWS * BLOCK_SIZE);
    this.cameras.main.setBounds(0, 0, WORLD_COLS * BLOCK_SIZE, WORLD_ROWS * BLOCK_SIZE);

    // Posicionar a câmera no jogador inicialmente
    this.cameras.main.centerOn(player.sprite.x, player.sprite.y);

    // Colisões do mundo estático
    this.physics.add.collider(player.sprite, world.blocksGroup);
    this.physics.add.collider(world.dropsGroup, world.blocksGroup);
    this.physics.add.collider(enemyManager.enemiesGroup, world.blocksGroup);

    // Coletar itens jogados no chão
    this.physics.add.overlap(player.sprite, world.dropsGroup, (pSprite, drop) => {
        // Tenta adicionar ao inventário
        if (inventory.addItem(drop.blockType)) {
            drop.destroy(); // Se foi adicionado com sucesso, destrói o físico no mundo
        }
    });

    // Dano ao Player
    this.physics.add.overlap(player.sprite, enemyManager.enemiesGroup, (pSprite, enemy) => {
        player.takeDamage(inventory);
    });

    this.input.keyboard.on('keydown-E', () => {
        inventory.toggle();
    });

    this.input.mouse.disableContextMenu();

    this.input.on('pointerdown', (pointer) => {
        // Ignorar cliques no mundo se o inventário estiver com um item pendurado no ponteiro
        if (inventory.isHoldingItem()) return;

        const x = pointer.worldX;
        const y = pointer.worldY;

        const gx = Math.floor(x / BLOCK_SIZE);
        const gy = Math.floor(y / BLOCK_SIZE);

        const typeToPlace = inventory.getHandBlockType();

        if (pointer.rightButtonDown()) {
            if (BLOCK_PLACEABLE[typeToPlace]) {
                if (world.grid[gy] && world.grid[gy][gx] === BLOCK_TYPES.EMPTY) {
                    world.placeBlock(gx, gy, typeToPlace);
                    inventory.consumeHandItem();
                }
            }
        } else {
            // Left click
            if (typeToPlace === BLOCK_TYPES.APPLE) {
                // Consome a maçã e regenera a fome
                if (player.eatApple()) {
                    inventory.consumeHandItem();
                }
            } else if (typeToPlace === BLOCK_TYPES.STONE_SWORD) {
                // Attack if holding sword
                player.attack();
            } else {
                // Otherwise break block
                world.breakBlock(gx, gy);
            }
        }
    });
}

function update(time, delta) {
    if (player) {
        player.update(delta, inventory);

        // Sync player tool sprite visibility to current item in hand
        const handType = inventory.getHandBlockType();
        player.updateTool(handType);

        // Dano da Espada nos Inimigos
        if (player.isAttacking && handType === BLOCK_TYPES.STONE_SWORD) {
            // Se usa um container, as hitboxes getBounds() funcionam, mas vamos garantir 
            // que pegamos os bounds da tool
            const swordBounds = player.toolVisual ? player.toolVisual.getBounds() : null;
            if (swordBounds) {
                enemyManager.enemiesGroup.getChildren().forEach(enemy => {
                    const enemyBounds = enemy.getBounds();
                    if (Phaser.Geom.Intersects.RectangleToRectangle(swordBounds, enemyBounds)) {
                        enemy.destroy();
                    }
                });
            }
        }

        // --- Atualização da Câmera estilo "Deadzone" ---
        const cam = this.cameras.main;

        // 75% deadzone no centro = acompanhamento flui nos 25% mais extremos da tela.
        // Tolerância de 1/8 do centro para cada lado (sobrou 1/4 no total pro lado = limit)
        const deadX = cam.width * 0.375;
        const deadY = cam.height * 0.375;

        // Limites da deadzone baseada no centro da câmera X e Y
        const minX = cam.scrollX + cam.width / 2 - deadX;
        const maxX = cam.scrollX + cam.width / 2 + deadX;
        const minY = cam.scrollY + cam.height / 2 - deadY;
        const maxY = cam.scrollY + cam.height / 2 + deadY;

        let targetCamX = cam.scrollX;
        let targetCamY = cam.scrollY;

        if (player.sprite.x < minX) {
            targetCamX -= (minX - player.sprite.x);
        } else if (player.sprite.x > maxX) {
            targetCamX += (player.sprite.x - maxX);
        }

        if (player.sprite.y < minY) {
            targetCamY -= (minY - player.sprite.y);
        } else if (player.sprite.y > maxY) {
            targetCamY += (player.sprite.y - maxY);
        }

        // Suaviza a transição da câmera (Lerp) para nunca solavancar e prender os limites
        cam.scrollX = Phaser.Math.Linear(cam.scrollX, targetCamX, 0.1);
        cam.scrollY = Phaser.Math.Linear(cam.scrollY, targetCamY, 0.1);

        cam.scrollX = Phaser.Math.Clamp(cam.scrollX, 0, WORLD_COLS * BLOCK_SIZE - cam.width);
        cam.scrollY = Phaser.Math.Clamp(cam.scrollY, 0, WORLD_ROWS * BLOCK_SIZE - cam.height);

        // --- Culling Viewport Dinâmico ---
        world.updateDynamicCulling(cam);
    }
    if (timeManager) {
        timeManager.update(delta);
    }
    if (enemyManager) {
        enemyManager.update(delta);
    }
}
