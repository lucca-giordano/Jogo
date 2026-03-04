import { World, BLOCK_SIZE, BLOCK_TYPES, BLOCK_PLACEABLE } from './World.js';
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

    this.load.image('sword_stone', './assets/Items/sword_silver.png');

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

    player = new Player(this, 400, 100);

    inventory = new Inventory(this);
    timeManager = new TimeManager(this, inventory);
    enemyManager = new EnemyManager(this, world, player, timeManager);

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
            // Left click: Attack if holding sword
            if (typeToPlace === BLOCK_TYPES.STONE_SWORD) {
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
        player.update();

        // Sync player tool sprite visibility to current item in hand
        const handType = inventory.getHandBlockType();
        if (handType === BLOCK_TYPES.STONE_SWORD) {
            player.toolSprite.setVisible(true);
        } else {
            player.toolSprite.setVisible(false);
        }

        // Dano da Espada nos Inimigos
        if (player.isAttacking && handType === BLOCK_TYPES.STONE_SWORD) {
            const swordBounds = player.toolSprite.getBounds();
            enemyManager.enemiesGroup.getChildren().forEach(enemy => {
                const enemyBounds = enemy.getBounds();
                if (Phaser.Geom.Intersects.RectangleToRectangle(swordBounds, enemyBounds)) {
                    enemy.destroy();
                }
            });
        }
    }
    if (timeManager) {
        timeManager.update(delta);
    }
    if (enemyManager) {
        enemyManager.update(delta);
    }
}
