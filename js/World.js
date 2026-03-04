export const BLOCK_SIZE = 32;
export const WORLD_COLS = 500; // 500 blocos (20x zoom = 16.000px lagura)
export const WORLD_ROWS = 110; // 110 blocos profundidade (teto expandido)

export const BLOCK_TYPES = {
    EMPTY: 0,
    DIRT: 1,
    WOOD: 2,
    STONE: 3,
    LEAVES: 4,
    PLANK: 5,
    STICK: 6,
    STONE_SWORD: 7,
    APPLE: 8,
    GRASS: 9
};

// Colors for the placeholders
export const BLOCK_COLORS = {
    [BLOCK_TYPES.DIRT]: 0x8b4513,  // SaddleBrown
    [BLOCK_TYPES.WOOD]: 0x5c4033,  // Dark Wood
    [BLOCK_TYPES.STONE]: 0x808080, // Gray
    [BLOCK_TYPES.LEAVES]: 0x228b22, // ForestGreen
    [BLOCK_TYPES.PLANK]: 0xd2b48c, // Burlywood/Light Brown
    [BLOCK_TYPES.STICK]: 0x8b4513, // SaddleBrown/Darker Brown
    [BLOCK_TYPES.STONE_SWORD]: 0x708090, // SlateGray
    [BLOCK_TYPES.APPLE]: 0xff0000, // Red color for Apple
    [BLOCK_TYPES.GRASS]: 0x32cd32  // LimeGreen
};

export const BLOCK_SPRITES = {
    [BLOCK_TYPES.DIRT]: 'dirt',
    [BLOCK_TYPES.WOOD]: 'trunk',
    [BLOCK_TYPES.STONE]: 'stone',
    [BLOCK_TYPES.LEAVES]: 'leaves',
    [BLOCK_TYPES.PLANK]: 'wood',
    [BLOCK_TYPES.STONE_SWORD]: 'sword_stone',
    [BLOCK_TYPES.APPLE]: 'apple',
    [BLOCK_TYPES.GRASS]: 'dirt_grass'
};

export const BLOCK_NAMES = {
    [BLOCK_TYPES.DIRT]: "Terra",
    [BLOCK_TYPES.WOOD]: "Madeira",
    [BLOCK_TYPES.STONE]: "Pedra",
    [BLOCK_TYPES.LEAVES]: "Folhas",
    [BLOCK_TYPES.PLANK]: "Tábua",
    [BLOCK_TYPES.STICK]: "Graveto",
    [BLOCK_TYPES.STONE_SWORD]: "Espada de Pedra",
    [BLOCK_TYPES.APPLE]: "Maçã",
    [BLOCK_TYPES.GRASS]: "Terra com Grama"
};

export const BLOCK_PLACEABLE = {
    [BLOCK_TYPES.EMPTY]: false,
    [BLOCK_TYPES.DIRT]: true,
    [BLOCK_TYPES.WOOD]: true,
    [BLOCK_TYPES.STONE]: true,
    [BLOCK_TYPES.LEAVES]: true,
    [BLOCK_TYPES.PLANK]: true,
    [BLOCK_TYPES.STICK]: false,
    [BLOCK_TYPES.STONE_SWORD]: false,
    [BLOCK_TYPES.APPLE]: false,
    [BLOCK_TYPES.GRASS]: true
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
            const surfaceY = 60;
            // Camada 1: Grass
            this.grid[surfaceY][x] = BLOCK_TYPES.GRASS;

            // Camadas subsolo puras (Terra)
            for (let y = surfaceY + 1; y <= surfaceY + 3; y++) {
                this.grid[y][x] = BLOCK_TYPES.DIRT;
            }

            // Camadas mistas com probabilidade contínua gerada por linha/profundidade (Estratificação)
            for (let y = surfaceY + 4; y < WORLD_ROWS; y++) {
                const depth = y - surfaceY; // Ex: depth=4 é a Camada 5 das regras pedidas
                let randomVal = Math.random();

                if (depth === 4) {
                    // Camada 5: 75% Terra, 25% Pedra
                    this.grid[y][x] = randomVal < 0.75 ? BLOCK_TYPES.DIRT : BLOCK_TYPES.STONE;
                } else if (depth === 5) {
                    // Camada 6: 50% Terra, 50% Pedra
                    this.grid[y][x] = randomVal < 0.50 ? BLOCK_TYPES.DIRT : BLOCK_TYPES.STONE;
                } else if (depth === 6) {
                    // Camada 7: 25% Terra, 75% Pedra
                    this.grid[y][x] = randomVal < 0.25 ? BLOCK_TYPES.DIRT : BLOCK_TYPES.STONE;
                } else {
                    // Camada 8 em diante (até o fundo de WORLD_ROWS 110): 100% Pedra
                    this.grid[y][x] = BLOCK_TYPES.STONE;
                }
            }

            // Chance de árvore na superfície (10%)
            if (Math.random() < 0.1) {
                if (this.spawnTree(x, surfaceY - 1)) {
                    treesSpawned++;
                }
            }
        }

        // Força pelo menos algumas árvores caso a aleatoriedade inicial seja muito baixa (ainda mais no mundo gigante)
        const targetTrees = Phaser.Math.Between(40, 60);
        let attempts = 0;
        const surfaceY = 60;
        while (treesSpawned < targetTrees && attempts < 2000) {
            attempts++;
            const randomX = Phaser.Math.Between(2, WORLD_COLS - 3);
            if (this.spawnTree(randomX, surfaceY - 1)) {
                treesSpawned++;
            }
        }
    }

    isSpaceClear(minX, maxX, minY, maxY) {
        // Check bounds against map limits
        if (minX < 0 || maxX >= WORLD_COLS || minY < 0 || maxY >= WORLD_ROWS) return false;

        // Ensure 1 block padding around this area has no Wood or Leaves
        const checkMinX = Math.max(0, minX - 1);
        const checkMaxX = Math.min(WORLD_COLS - 1, maxX + 1);
        const checkMinY = Math.max(0, minY - 1);
        const checkMaxY = Math.min(WORLD_ROWS - 1, maxY + 1);

        for (let y = checkMinY; y <= checkMaxY; y++) {
            for (let x = checkMinX; x <= checkMaxX; x++) {
                const b = this.grid[y][x];
                if (b === BLOCK_TYPES.WOOD || b === BLOCK_TYPES.LEAVES) {
                    return false;
                }
            }
        }
        return true;
    }

    spawnTree(x, baseY) {
        // 5 Variantes: 1, 2 = Normais; 3 = Sequoia; 4 = Chorão; 5 = Pinheiro
        const treeType = Phaser.Math.Between(1, 5);

        let minX, maxX, minY, maxY;

        if (treeType === 1) { // Pequena
            minX = x - 1; maxX = x + 1; minY = baseY - 2; maxY = baseY;
        } else if (treeType === 2) { // Grande
            minX = x - 2; maxX = x + 2; minY = baseY - 5; maxY = baseY;
        } else if (treeType === 3) { // Sequoia
            minX = x - 3; maxX = x + 4; minY = baseY - 17; maxY = baseY;
        } else if (treeType === 4) { // Chorão
            minX = x - 4; maxX = x + 4; minY = baseY - 9; maxY = baseY;
        } else if (treeType === 5) { // Pinheiro
            minX = x - 2; maxX = x + 2; minY = baseY - 20; maxY = baseY;
        }

        if (!this.isSpaceClear(minX, maxX, minY, maxY)) {
            return false;
        }

        if (treeType === 1) {
            // Modelo 1: Árvore Pequena
            this.grid[baseY][x] = BLOCK_TYPES.WOOD;
            this.grid[baseY - 1][x] = BLOCK_TYPES.WOOD;
            const topY = baseY - 2;
            for (let i = -1; i <= 1; i++) this.grid[topY + 1][x + i] = BLOCK_TYPES.LEAVES;
            this.grid[topY][x] = BLOCK_TYPES.LEAVES;

        } else if (treeType === 2) {
            // Modelo 2: Árvore Grande
            const trunkHeight = Phaser.Math.Between(3, 4);
            for (let i = 0; i < trunkHeight; i++) this.grid[baseY - i][x] = BLOCK_TYPES.WOOD;
            const topY = baseY - trunkHeight;
            for (let i = -2; i <= 2; i++) this.grid[topY + 1][x + i] = BLOCK_TYPES.LEAVES;
            for (let i = -1; i <= 1; i++) this.grid[topY][x + i] = BLOCK_TYPES.LEAVES;
            this.grid[topY - 1][x] = BLOCK_TYPES.LEAVES;

        } else if (treeType === 3) {
            // Sequoia (Gigante 1) - Tronco duplo
            const trunkHeight = Phaser.Math.Between(10, 15);
            for (let i = 0; i < trunkHeight; i++) {
                this.grid[baseY - i][x] = BLOCK_TYPES.WOOD;
                this.grid[baseY - i][x + 1] = BLOCK_TYPES.WOOD;
            }
            const topY = baseY - trunkHeight;
            // Copa imensa
            for (let i = -3; i <= 4; i++) this.grid[topY + 2][x + i] = BLOCK_TYPES.LEAVES;
            for (let i = -3; i <= 4; i++) this.grid[topY + 1][x + i] = BLOCK_TYPES.LEAVES;
            for (let i = -2; i <= 3; i++) this.grid[topY][x + i] = BLOCK_TYPES.LEAVES;
            for (let i = -1; i <= 2; i++) this.grid[topY - 1][x + i] = BLOCK_TYPES.LEAVES;
            this.grid[topY - 2][x] = BLOCK_TYPES.LEAVES;
            this.grid[topY - 2][x + 1] = BLOCK_TYPES.LEAVES;

        } else if (treeType === 4) {
            // Chorão (Gigante 2)
            const trunkHeight = Phaser.Math.Between(5, 7);
            for (let i = 0; i < trunkHeight; i++) this.grid[baseY - i][x] = BLOCK_TYPES.WOOD;
            const topY = baseY - trunkHeight;
            // Copa caída
            for (let i = -4; i <= 4; i++) this.grid[topY + 1][x + i] = BLOCK_TYPES.LEAVES;
            for (let i = -3; i <= 3; i++) this.grid[topY][x + i] = BLOCK_TYPES.LEAVES;
            for (let i = -2; i <= 2; i++) this.grid[topY - 1][x + i] = BLOCK_TYPES.LEAVES;
            this.grid[topY - 2][x] = BLOCK_TYPES.LEAVES;
            // Caimentos descendo
            this.grid[topY + 2][x - 4] = BLOCK_TYPES.LEAVES;
            this.grid[topY + 3][x - 4] = BLOCK_TYPES.LEAVES;
            this.grid[topY + 2][x + 4] = BLOCK_TYPES.LEAVES;
            this.grid[topY + 3][x + 4] = BLOCK_TYPES.LEAVES;
            this.grid[topY + 2][x - 3] = BLOCK_TYPES.LEAVES;
            this.grid[topY + 2][x + 3] = BLOCK_TYPES.LEAVES;

        } else if (treeType === 5) {
            // Pinheiro Alto (Gigante 3)
            const trunkHeight = Phaser.Math.Between(12, 18);
            for (let i = 0; i < trunkHeight; i++) this.grid[baseY - i][x] = BLOCK_TYPES.WOOD;
            const topY = baseY - trunkHeight;
            // Cone subindo alternado com galhos (para dar aparência de pinheiro e garantir estrutura sólida em array)
            const fillLevels = [8, 6, 4, 2, 1, 0];
            for (let level of fillLevels) {
                if (topY + level <= baseY) {
                    for (let i = (level > 4 ? -2 : -1); i <= (level > 4 ? 2 : 1); i++) {
                        this.grid[topY + level][x + i] = BLOCK_TYPES.LEAVES;
                    }
                }
            }
            this.grid[topY - 1][x] = BLOCK_TYPES.LEAVES;
            this.grid[topY - 2][x] = BLOCK_TYPES.LEAVES;
        }

        return true;
    }

    // Mantida vazia por compatibilidade pontual (Não gera Sprites do mundo todo no Início)
    renderWorld() {
        // Culling will handle it
    }

    updateDynamicCulling(camera) {
        // Calculate the grid range visible to the camera
        // Add a padding of 3 blocks to prevent edge popping
        const padding = 3;

        const startCol = Math.max(0, Math.floor(camera.worldView.x / BLOCK_SIZE) - padding);
        const endCol = Math.min(WORLD_COLS - 1, Math.floor(camera.worldView.right / BLOCK_SIZE) + padding);

        const startRow = Math.max(0, Math.floor(camera.worldView.y / BLOCK_SIZE) - padding);
        const endRow = Math.min(WORLD_ROWS - 1, Math.floor(camera.worldView.bottom / BLOCK_SIZE) + padding);

        // Track what we expect to be visible this frame
        const currentlyVisible = new Set();

        for (let y = startRow; y <= endRow; y++) {
            for (let x = startCol; x <= endCol; x++) {
                const blockType = this.grid[y][x];
                if (blockType !== BLOCK_TYPES.EMPTY) {
                    // Unique identifier for the grid cell
                    const blockId = `${x},${y}`;
                    currentlyVisible.add(blockId);

                    // Se não tem sprite instanciado, crie agora
                    if (!this.blockSprites[y][x]) {
                        this.createBlockSprite(x, y, blockType);
                    }
                }
            }
        }

        // Segunda passada iterativa APENAS para limpar. Note que iterar WORLD inteiro de 500x60 todo frame
        // seria custoso. A forma otimizada será varrer a lista atual de Sprites no blocksGroup e destruir os longe:
        // Culling out of view
        const childrenList = this.blocksGroup.getChildren();
        const outOfBoundsSprites = [];

        for (let i = 0; i < childrenList.length; i++) {
            const sprite = childrenList[i];
            const gx = Math.round(sprite.x / BLOCK_SIZE);
            const gy = Math.round(sprite.y / BLOCK_SIZE);

            // Verifica as instâncias criadas fora da Camera Box (Viewport)
            if (gx < startCol || gx > endCol || gy < startRow || gy > endRow) {
                outOfBoundsSprites.push(sprite);
                this.blockSprites[gy][gx] = null;
            }
        }

        // Destruir sprites que ficaram de fora
        for (let sprite of outOfBoundsSprites) {
            sprite.destroy();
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

        // Camada de background: Troncos e Folhas perdem a hitbox de movimentação sólida
        if (type === BLOCK_TYPES.WOOD || type === BLOCK_TYPES.LEAVES) {
            blockObj.body.checkCollision.none = true;
            blockObj.setDepth(-1); // Opcional visualmente: fica por trás do jogador
        }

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

        // Lógica de Drops e Maçãs
        let dropType = type;
        if (type === BLOCK_TYPES.LEAVES) {
            if (Math.random() <= 0.07) {
                dropType = BLOCK_TYPES.APPLE;
            } else {
                dropType = BLOCK_TYPES.EMPTY; // Sem dropar folha
            }
        }

        if (dropType !== BLOCK_TYPES.EMPTY) {
            // Dropar item físico (um mini retângulo)
            this.spawnDrop(gx, gy, dropType);
        }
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
