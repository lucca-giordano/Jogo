export const BLOCK_SIZE = 32;
export const WORLD_COLS = 25; // 800 / 32
export const WORLD_ROWS = 19; // 608 / 32

export const BLOCK_TYPES = {
    EMPTY: 0,
    DIRT: 1,
    WOOD: 2,
    STONE: 3,
    LEAVES: 4,
    PLANK: 5,
    STICK: 6,
    STONE_SWORD: 7
};

// Colors for the placeholders
export const BLOCK_COLORS = {
    [BLOCK_TYPES.DIRT]: 0x8b4513,  // SaddleBrown
    [BLOCK_TYPES.WOOD]: 0x5c4033,  // Dark Wood
    [BLOCK_TYPES.STONE]: 0x808080, // Gray
    [BLOCK_TYPES.LEAVES]: 0x228b22, // ForestGreen
    [BLOCK_TYPES.PLANK]: 0xd2b48c, // Burlywood/Light Brown
    [BLOCK_TYPES.STICK]: 0x8b4513, // SaddleBrown/Darker Brown
    [BLOCK_TYPES.STONE_SWORD]: 0x708090 // SlateGray
};

export const BLOCK_SPRITES = {
    [BLOCK_TYPES.DIRT]: 'dirt',
    [BLOCK_TYPES.WOOD]: 'trunk',
    [BLOCK_TYPES.STONE]: 'stone',
    [BLOCK_TYPES.LEAVES]: 'leaves',
    [BLOCK_TYPES.PLANK]: 'wood',
    [BLOCK_TYPES.STONE_SWORD]: 'sword_stone'
};

export const BLOCK_NAMES = {
    [BLOCK_TYPES.DIRT]: "Terra",
    [BLOCK_TYPES.WOOD]: "Madeira",
    [BLOCK_TYPES.STONE]: "Pedra",
    [BLOCK_TYPES.LEAVES]: "Folhas",
    [BLOCK_TYPES.PLANK]: "Tábua",
    [BLOCK_TYPES.STICK]: "Graveto",
    [BLOCK_TYPES.STONE_SWORD]: "Espada de Pedra"
};

export const BLOCK_PLACEABLE = {
    [BLOCK_TYPES.EMPTY]: false,
    [BLOCK_TYPES.DIRT]: true,
    [BLOCK_TYPES.WOOD]: true,
    [BLOCK_TYPES.STONE]: true,
    [BLOCK_TYPES.LEAVES]: true,
    [BLOCK_TYPES.PLANK]: true,
    [BLOCK_TYPES.STICK]: false,
    [BLOCK_TYPES.STONE_SWORD]: false
};

export function createItemVisual(scene, x, y, type, baseSize = 32) {
    const container = scene.add.container(x, y);

    if (type === BLOCK_TYPES.EMPTY) {
        return container;
    }

    if (type === BLOCK_TYPES.STICK) {
        // Retângulo 8x24 centralizado
        const w = (8 / 32) * baseSize;
        const h = (24 / 32) * baseSize;
        const stick = scene.add.rectangle(0, 0, w, h, BLOCK_COLORS[type]);
        container.add(stick);
    }
    else {
        const spriteKey = BLOCK_SPRITES[type];
        if (spriteKey) {
            const block = scene.add.image(0, 0, spriteKey);
            block.setDisplaySize(baseSize, baseSize);
            container.add(block);
        } else {
            // Bloco Genérico: retângulo de baseSize x baseSize
            const block = scene.add.rectangle(0, 0, baseSize, baseSize, BLOCK_COLORS[type] || 0xffffff);
            block.setStrokeStyle(1, 0x000000, 0.4);
            container.add(block);
        }
    }

    // Guardar a referência real de hit bounds baseada no Container/Children se necessário, mas manter centralizado
    // setSize afeta as zonas interativas do container se decidirmos usar Phaser.Input nele
    container.setSize(baseSize, baseSize);

    return container;
}

export class World {
    constructor(scene) {
        this.scene = scene;
        // The 2D grid storing block types
        this.grid = [];
        // The 2D grid storing Phaser GameObjects (Rectangles)
        this.blockSprites = [];
        // A physics static group to hold all solid blocks for collision
        this.blocksGroup = this.scene.physics.add.staticGroup();
        this.dropsGroup = this.scene.physics.add.group(); // Grupos para os itens caídos

        this.generateWorld();
        this.renderWorld();
    }

    generateWorld() {
        for (let y = 0; y < WORLD_ROWS; y++) {
            this.grid[y] = [];
            this.blockSprites[y] = [];
            for (let x = 0; x < WORLD_COLS; x++) {
                this.grid[y][x] = BLOCK_TYPES.EMPTY;
                this.blockSprites[y][x] = null;
            }
        }

        let treesSpawned = 0;

        for (let x = 0; x < WORLD_COLS; x++) {
            // Camada 1 (Superfície - Y: 0)
            this.grid[WORLD_ROWS - 5][x] = BLOCK_TYPES.DIRT;
            // Camada 2 (Y: 1)
            this.grid[WORLD_ROWS - 4][x] = Math.random() < 0.75 ? BLOCK_TYPES.DIRT : BLOCK_TYPES.STONE;
            // Camada 3 (Y: 2)
            this.grid[WORLD_ROWS - 3][x] = Math.random() < 0.25 ? BLOCK_TYPES.DIRT : BLOCK_TYPES.STONE;
            // Camadas 4 e 5 (Fundo do mapa)
            this.grid[WORLD_ROWS - 2][x] = BLOCK_TYPES.STONE;
            this.grid[WORLD_ROWS - 1][x] = BLOCK_TYPES.STONE;

            // Chance de árvore
            if (Math.random() < 0.1) {
                if (this.spawnTree(x, WORLD_ROWS - 6)) {
                    treesSpawned++;
                }
            }
        }

        // Força pelo menos 3 a 5 árvores caso a aleatoriedade inicial seja muito baixa
        const targetTrees = Phaser.Math.Between(3, 5);
        let attempts = 0;
        while (treesSpawned < targetTrees && attempts < 100) {
            attempts++;
            const randomX = Phaser.Math.Between(2, WORLD_COLS - 3);
            if (this.spawnTree(randomX, WORLD_ROWS - 6)) {
                treesSpawned++;
            }
        }
    }

    spawnTree(x, baseY) {
        const isLarge = Math.random() < 0.5;
        const canopyWidth = isLarge ? 5 : 3;
        const halfCanopy = Math.floor(canopyWidth / 2);

        // Regra: Verifica limites do mapa para não desenhar folhas pra fora
        if (x < halfCanopy || x > WORLD_COLS - 1 - halfCanopy) {
            return false;
        }

        // Não nascer grudada com outra já existente (checa se base está vazia)
        if (this.grid[baseY][x] !== BLOCK_TYPES.EMPTY) {
            return false;
        }

        if (isLarge) {
            // Modelo 2: Árvore Grande
            const trunkHeight = Math.floor(Math.random() * 2) + 3; // 3 ou 4
            for (let i = 0; i < trunkHeight; i++) {
                if (this.grid[baseY - i][x] === BLOCK_TYPES.EMPTY) {
                    this.grid[baseY - i][x] = BLOCK_TYPES.WOOD;
                }
            }

            const topY = baseY - trunkHeight;

            // Base da copa (5 de largura)
            for (let i = -2; i <= 2; i++) {
                if (this.grid[topY + 1][x + i] === BLOCK_TYPES.EMPTY) this.grid[topY + 1][x + i] = BLOCK_TYPES.LEAVES;
            }
            // Meio da copa (3 de largura)
            for (let i = -1; i <= 1; i++) {
                if (this.grid[topY][x + i] === BLOCK_TYPES.EMPTY) this.grid[topY][x + i] = BLOCK_TYPES.LEAVES;
            }
            // Topo (1 de largura)
            if (this.grid[topY - 1][x] === BLOCK_TYPES.EMPTY) this.grid[topY - 1][x] = BLOCK_TYPES.LEAVES;

        } else {
            // Modelo 1: Árvore Pequena
            if (this.grid[baseY][x] === BLOCK_TYPES.EMPTY) this.grid[baseY][x] = BLOCK_TYPES.WOOD;
            if (this.grid[baseY - 1][x] === BLOCK_TYPES.EMPTY) this.grid[baseY - 1][x] = BLOCK_TYPES.WOOD;

            const topY = baseY - 2;

            // Base da copa (3 de largura)
            for (let i = -1; i <= 1; i++) {
                if (this.grid[topY + 1][x + i] === BLOCK_TYPES.EMPTY) this.grid[topY + 1][x + i] = BLOCK_TYPES.LEAVES;
            }
            // Topo (1 de largura)
            if (this.grid[topY][x] === BLOCK_TYPES.EMPTY) this.grid[topY][x] = BLOCK_TYPES.LEAVES;
        }

        return true;
    }

    renderWorld() {
        for (let y = 0; y < WORLD_ROWS; y++) {
            for (let x = 0; x < WORLD_COLS; x++) {
                const blockType = this.grid[y][x];
                if (blockType !== BLOCK_TYPES.EMPTY) {
                    this.createBlockSprite(x, y, blockType);
                }
            }
        }
    }

    createBlockSprite(x, y, type) {
        const spriteKey = BLOCK_SPRITES[type];
        const pixelX = x * BLOCK_SIZE;
        const pixelY = y * BLOCK_SIZE;

        let blockObj;
        if (spriteKey) {
            blockObj = this.scene.add.image(pixelX, pixelY, spriteKey);
            if (type === BLOCK_TYPES.WOOD) {
                // Manter proporção original, escalando pela largura e usando origem na base
                const scale = BLOCK_SIZE / blockObj.width;
                blockObj.setScale(scale);
                blockObj.setOrigin(0.5, 1);
                blockObj.setPosition(pixelX + BLOCK_SIZE / 2, pixelY + BLOCK_SIZE);
            } else {
                blockObj.setOrigin(0, 0);
                blockObj.setDisplaySize(BLOCK_SIZE, BLOCK_SIZE);
            }
        } else {
            const color = BLOCK_COLORS[type] || 0xffffff;
            blockObj = this.scene.add.rectangle(pixelX, pixelY, BLOCK_SIZE, BLOCK_SIZE, color)
                .setOrigin(0, 0);
            blockObj.setStrokeStyle(1, 0x000000, 0.5);
        }

        // Add to the physics static group
        this.blocksGroup.add(blockObj);
        // Sync static body to origin 0,0 position
        blockObj.body.updateFromGameObject();

        this.blockSprites[y][x] = blockObj;
    }

    breakBlock(gx, gy) {
        if (gx < 0 || gx >= WORLD_COLS || gy < 0 || gy >= WORLD_ROWS) return;

        const type = this.grid[gy][gx];
        if (type === BLOCK_TYPES.EMPTY) return;

        // Limpar do grid
        this.grid[gy][gx] = BLOCK_TYPES.EMPTY;

        // Remover sprite e física
        const sprite = this.blockSprites[gy][gx];
        if (sprite) {
            sprite.destroy();
            this.blockSprites[gy][gx] = null;
        }

        // Dropar item físico (um mini retângulo)
        this.spawnDrop(gx, gy, type);
    }

    placeBlock(gx, gy, type) {
        if (gx < 0 || gx >= WORLD_COLS || gy < 0 || gy >= WORLD_ROWS) return;
        if (this.grid[gy][gx] !== BLOCK_TYPES.EMPTY) return;

        this.grid[gy][gx] = type;
        this.createBlockSprite(gx, gy, type);
    }

    spawnDrop(gx, gy, type) {
        const pixelX = gx * BLOCK_SIZE + BLOCK_SIZE / 2;
        const pixelY = gy * BLOCK_SIZE + BLOCK_SIZE / 2;

        const containerVisual = createItemVisual(this.scene, pixelX, pixelY, type, BLOCK_SIZE / 2);
        this.dropsGroup.add(containerVisual);

        // Configurar física do drop no Container
        this.scene.physics.add.existing(containerVisual);

        // Need to set body size since container physics are sometimes zero-sized
        containerVisual.body.setSize(BLOCK_SIZE / 2, BLOCK_SIZE / 2);
        containerVisual.body.setOffset(-BLOCK_SIZE / 4, -BLOCK_SIZE / 4);

        containerVisual.body.setBounce(0.4);
        containerVisual.body.setCollideWorldBounds(true);
        containerVisual.body.setVelocity(Phaser.Math.Between(-50, 50), -150);

        // Armazena o tipo de bloco no drop para uso no inventário
        containerVisual.blockType = type;
    }
}
