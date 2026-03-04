import { BLOCK_COLORS, BLOCK_TYPES, BLOCK_NAMES, createItemVisual } from './World.js';

export class Inventory {
    constructor(scene) {
        this.scene = scene;

        this.slots = [];
        this.maxSlots = 20; // 0-8: Backpack, 9: Hand, 10-18: Crafting, 19: Output
        this.handSlotIndex = 9;
        this.craftingStartIndex = 10;
        this.craftingEndIndex = 18;
        this.outputSlotIndex = 19;

        this.isOpen = false;

        this.startX = 20;
        this.startY = 20;
        this.slotSize = 40;
        this.spacing = 10;

        this.initSlots();
        this.createUI();
        this.createTooltip();
        this.setupHeldItem();

        // Track dragging state for right click distribution
        this.isDistributing = false;
        this.distributedSlotsThisDrag = new Set();

        this.scene.input.on('pointerup', (pointer) => {
            if (pointer.rightButtonReleased()) {
                this.isDistributing = false;
                this.distributedSlotsThisDrag.clear();
            }
        });
    }

    initSlots() {
        for (let i = 0; i < this.maxSlots; i++) {
            this.slots.push({
                type: BLOCK_TYPES.EMPTY,
                amount: 0,
                uiOutline: null,
                uiBg: null,
                uiIconContainer: null,
                uiText: null
            });
        }
    }

    createUI() {
        this.mainGroup = this.scene.add.group();
        this.handGroup = this.scene.add.group();

        // BP (0-8)
        for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 3; col++) {
                const index = row * 3 + col;
                const x = this.startX + col * (this.slotSize + this.spacing);
                const y = this.startY + row * (this.slotSize + this.spacing);
                this.drawSlot(index, x, y, this.mainGroup);
            }
        }

        // Hand (9)
        const handX = this.scene.scale.width - this.slotSize - 20;
        const handY = 20;
        this.drawSlot(this.handSlotIndex, handX, handY, this.handGroup, 0xffff00);

        const handLabel = this.scene.add.text(handX + this.slotSize / 2, handY - 15, "Mão (1)", { fontSize: '12px', fill: '#fff' })
            .setOrigin(0.5).setScrollFactor(0);
        this.handGroup.add(handLabel);

        // HP
        this.hp = 3;
        const hpGroup = this.scene.add.group();
        const heartSize = 20;
        const heartSpacing = 5;
        this.hearts = [];

        const heartsStartX = handX - (3 * (heartSize + heartSpacing)) - 10;
        for (let i = 0; i < 3; i++) {
            const hx = heartsStartX + i * (heartSize + heartSpacing);
            const hy = handY + (this.slotSize / 2) - (heartSize / 2);
            const heart = this.scene.add.rectangle(hx, hy, heartSize, heartSize, 0xff0000)
                .setOrigin(0, 0).setScrollFactor(0);
            this.hearts.push(heart);
            hpGroup.add(heart);
        }

        // Time 
        this.timeLabel = this.scene.add.text(handX + this.slotSize, handY + this.slotSize + 10, "Status: Dia", { fontSize: '14px', fill: '#fff' })
            .setOrigin(1, 0).setScrollFactor(0);
        this.handGroup.add(this.timeLabel);

        // Night Counter
        this.nightLabel = this.scene.add.text(handX + this.slotSize, handY + this.slotSize + 28, "Noite: 0", { fontSize: '14px', fill: '#fff' })
            .setOrigin(1, 0).setScrollFactor(0);
        this.handGroup.add(this.nightLabel);

        // Hotkeys
        this.scene.input.keyboard.on('keydown-ONE', () => this.moveToHand(0));
        this.scene.input.keyboard.on('keydown-TWO', () => this.moveToHand(1));
        this.scene.input.keyboard.on('keydown-THREE', () => this.moveToHand(2));

        // Crafting (10-18)
        const craftStartX = this.startX + 3 * (this.slotSize + this.spacing) + 40;
        for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 3; col++) {
                const index = this.craftingStartIndex + row * 3 + col;
                const x = craftStartX + col * (this.slotSize + this.spacing);
                const y = this.startY + row * (this.slotSize + this.spacing);
                this.drawSlot(index, x, y, this.mainGroup);
            }
        }

        const craftLabel = this.scene.add.text(craftStartX + 1.5 * (this.slotSize + this.spacing), this.startY - 15, "Crafting", { fontSize: '12px', fill: '#fff' })
            .setOrigin(0.5).setScrollFactor(0);
        this.mainGroup.add(craftLabel);

        // Output (19)
        const outputX = craftStartX + 3 * (this.slotSize + this.spacing) + 20;
        const outputY = this.startY + (this.slotSize + this.spacing);
        this.drawSlot(this.outputSlotIndex, outputX, outputY, this.mainGroup, 0x00ff00);

        const outLabel = this.scene.add.text(outputX + this.slotSize / 2, outputY - 15, "Output", { fontSize: '12px', fill: '#fff' })
            .setOrigin(0.5).setScrollFactor(0);
        this.mainGroup.add(outLabel);

        this.updateUIVisibility();
    }

    drawSlot(index, x, y, group, outlineColor = 0xffffff) {
        // Outline / Interaction zone
        const outline = this.scene.add.rectangle(x, y, this.slotSize, this.slotSize, 0x000000, 0)
            .setOrigin(0, 0).setScrollFactor(0).setStrokeStyle(2, outlineColor)
            .setInteractive();

        // Static background (always black/dark grey)
        const bg = this.scene.add.rectangle(x + 2, y + 2, this.slotSize - 4, this.slotSize - 4, 0x333333, 0.8)
            .setOrigin(0, 0).setScrollFactor(0);

        outline.slotIndex = index;

        // Container for the dynamic item visual
        const iconContainer = this.scene.add.container(x + this.slotSize / 2, y + this.slotSize / 2)
            .setScrollFactor(0);

        const text = this.scene.add.text(x + this.slotSize - 4, y + this.slotSize - 4, '', { fontSize: '14px', fill: '#fff', fontStyle: 'bold' })
            .setOrigin(1, 1).setScrollFactor(0);

        // Bring text to front inside the inventory layers
        text.setDepth(20);
        iconContainer.setDepth(15);
        outline.setDepth(20);

        group.addMultiple([outline, bg, iconContainer, text]);

        this.slots[index].uiOutline = outline;
        this.slots[index].uiBg = bg;
        this.slots[index].uiIconContainer = iconContainer;
        this.slots[index].uiText = text;

        // Listeners for click and tooltip
        outline.on('pointerover', () => this.showTooltip(index));
        outline.on('pointerout', () => this.hideTooltip());

        outline.on('pointerdown', (pointer) => {
            if (!this.isOpen && index !== this.handSlotIndex) return;
            this.handleSlotClick(index, pointer);
        });

        outline.on('pointermove', (pointer) => {
            if (!this.isOpen && index !== this.handSlotIndex) return;
            if (pointer.rightButtonDown() && this.isDistributing) {
                this.handleSlotDistribute(index);
            }
        });
    }

    setHP(newHp) {
        this.hp = newHp;
        for (let i = 0; i < this.hearts.length; i++) {
            if (i < this.hp) {
                this.hearts[i].setVisible(true);
            } else {
                this.hearts[i].setVisible(false);
            }
        }
    }

    setupHeldItem() {
        this.heldItem = {
            type: BLOCK_TYPES.EMPTY,
            amount: 0
        };

        this.heldContainer = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(100);
        this.heldText = this.scene.add.text(12, 12, '', { fontSize: '14px', fill: '#fff', fontStyle: 'bold' })
            .setOrigin(1, 1).setScrollFactor(0).setDepth(101);

        this.scene.input.on('pointermove', (pointer) => {
            if (this.heldItem.amount > 0) {
                this.heldContainer.x = pointer.x;
                this.heldContainer.y = pointer.y;
                this.heldText.x = pointer.x + 12;
                this.heldText.y = pointer.y + 12;
            }
        });
    }

    updateHeldUI() {
        this.heldContainer.removeAll(true);
        if (this.heldItem.type !== BLOCK_TYPES.EMPTY && this.heldItem.amount > 0) {
            const visual = createItemVisual(this.scene, 0, 0, this.heldItem.type, this.slotSize / 2);
            this.heldContainer.add(visual);
            this.heldText.setText(this.heldItem.amount.toString());
            this.heldText.setVisible(true);
        } else {
            this.heldItem.type = BLOCK_TYPES.EMPTY;
            this.heldItem.amount = 0;
            this.heldText.setVisible(false);
        }
    }

    handleSlotClick(index, pointer) {
        if (index === this.outputSlotIndex) {
            if (this.slots[index].type !== BLOCK_TYPES.EMPTY) {
                this.retrieveFromOutput();
            }
            return;
        }

        const slot = this.slots[index];

        if (pointer.leftButtonDown()) {
            if (this.heldItem.type === BLOCK_TYPES.EMPTY) {
                // Grab all
                this.heldItem.type = slot.type;
                this.heldItem.amount = slot.amount;
                slot.amount = 0;
            } else {
                if (slot.type === BLOCK_TYPES.EMPTY) {
                    // Drop all
                    slot.type = this.heldItem.type;
                    slot.amount = this.heldItem.amount;
                    this.heldItem.amount = 0;
                } else if (slot.type === this.heldItem.type) {
                    // Merge
                    slot.amount += this.heldItem.amount;
                    this.heldItem.amount = 0;
                } else {
                    // Swap
                    const tempType = slot.type;
                    const tempAmnt = slot.amount;
                    slot.type = this.heldItem.type;
                    slot.amount = this.heldItem.amount;
                    this.heldItem.type = tempType;
                    this.heldItem.amount = tempAmnt;
                }
            }
        }
        else if (pointer.rightButtonDown()) {
            if (this.heldItem.type === BLOCK_TYPES.EMPTY && slot.amount > 0) {
                // Split Half
                const half = Math.ceil(slot.amount / 2);
                this.heldItem.type = slot.type;
                this.heldItem.amount = half;
                slot.amount -= half;
            } else if (this.heldItem.amount > 0) {
                // Start tracking Drag Distribute
                this.isDistributing = true;
                this.distributedSlotsThisDrag.clear();
                this.handleSlotDistribute(index);
            }
        }

        this.updateSlotUI(index);
        this.updateHeldUI();
        this.checkRecipe();

        if (slot.amount <= 0) this.hideTooltip();
    }

    handleSlotDistribute(index) {
        if (!this.isDistributing || this.heldItem.amount <= 0 || index === this.outputSlotIndex) return;
        if (this.distributedSlotsThisDrag.has(index)) return;

        const slot = this.slots[index];

        if (slot.type === BLOCK_TYPES.EMPTY || slot.type === this.heldItem.type) {
            slot.type = this.heldItem.type;
            slot.amount++;
            this.heldItem.amount--;
            this.distributedSlotsThisDrag.add(index);

            this.updateSlotUI(index);
            this.updateHeldUI();
            this.checkRecipe();
        }
    }

    retrieveFromOutput() {
        const outSlot = this.slots[this.outputSlotIndex];
        if (outSlot.type === BLOCK_TYPES.EMPTY) return;

        if (this.heldItem.type === BLOCK_TYPES.EMPTY || this.heldItem.type === outSlot.type) {
            let amountToTake = outSlot.amount;

            if (this.heldItem.type === BLOCK_TYPES.EMPTY) {
                this.heldItem.type = outSlot.type;
            }
            this.heldItem.amount += amountToTake;

            outSlot.type = BLOCK_TYPES.EMPTY;
            outSlot.amount = 0;

            this.consumeCraftingMaterials();
            this.updateSlotUI(this.outputSlotIndex);
            this.updateHeldUI();
            this.checkRecipe();
        }
    }

    toggle() {
        this.isOpen = !this.isOpen;
        this.updateUIVisibility();
        if (!this.isOpen) {
            this.hideTooltip();
        }
    }

    updateUIVisibility() {
        this.mainGroup.setVisible(this.isOpen);

        for (let i = 0; i < this.maxSlots; i++) {
            if (i === this.handSlotIndex) continue;

            if (!this.isOpen) {
                this.slots[i].uiIconContainer.setVisible(false);
                this.slots[i].uiText.setVisible(false);
                this.slots[i].uiOutline.disableInteractive();
            } else {
                if (this.slots[i].type !== BLOCK_TYPES.EMPTY && this.slots[i].amount > 0) {
                    this.slots[i].uiIconContainer.setVisible(true);
                    this.slots[i].uiText.setVisible(true);
                }
                this.slots[i].uiOutline.setInteractive();
            }
        }
    }

    addItem(type) {
        const validSlots = [...Array(10).keys()];

        for (let i of validSlots) {
            if (this.slots[i].type === type) {
                this.slots[i].amount++;
                this.updateSlotUI(i);
                return true;
            }
        }

        for (let i of validSlots) {
            if (this.slots[i].type === BLOCK_TYPES.EMPTY) {
                this.slots[i].type = type;
                this.slots[i].amount = 1;
                this.updateSlotUI(i);
                return true;
            }
        }
        return false;
    }

    consumeHandItem() {
        const hand = this.slots[this.handSlotIndex];
        if (hand.type === BLOCK_TYPES.EMPTY) return null;

        const typeToPlace = hand.type;
        hand.amount--;
        if (hand.amount <= 0) {
            hand.type = BLOCK_TYPES.EMPTY;
        }
        this.updateSlotUI(this.handSlotIndex);
        return typeToPlace;
    }

    getHandBlockType() {
        return this.slots[this.handSlotIndex].type;
    }

    moveToHand(slotIndex) {
        const slot = this.slots[slotIndex];
        const hand = this.slots[this.handSlotIndex];

        const tempType = hand.type;
        const tempAmount = hand.amount;

        hand.type = slot.type;
        hand.amount = slot.amount;

        slot.type = tempType;
        slot.amount = tempAmount;

        this.updateSlotUI(slotIndex);
        this.updateSlotUI(this.handSlotIndex);
        this.checkRecipe();
    }

    updateSlotUI(index) {
        const slot = this.slots[index];
        slot.uiIconContainer.removeAll(true); // Clear previous visual

        if (slot.type === BLOCK_TYPES.EMPTY || slot.amount <= 0) {
            slot.type = BLOCK_TYPES.EMPTY;
            slot.amount = 0;
            slot.uiIconContainer.setVisible(false);
            slot.uiText.setText('');
        } else {
            const visual = createItemVisual(this.scene, 0, 0, slot.type, this.slotSize / 2);
            slot.uiIconContainer.add(visual);

            if (this.isOpen || index === this.handSlotIndex) {
                slot.uiIconContainer.setVisible(true);
            }
            slot.uiText.setText(slot.amount.toString());
            if (this.isOpen || index === this.handSlotIndex) {
                slot.uiText.setVisible(true);
            }
        }
    }

    isHoldingItem() {
        return this.heldItem && this.heldItem.amount > 0;
    }

    // --- TOOLTIP LOGIC ---
    createTooltip() {
        const bg = this.scene.add.rectangle(0, 0, 80, 24, 0x000000, 0.8)
            .setOrigin(0, 0).setScrollFactor(0);
        const txt = this.scene.add.text(4, 4, "", { fontSize: '12px', fill: '#fff' })
            .setScrollFactor(0);

        this.tooltipGroup = this.scene.add.group([bg, txt]);
        this.tooltipTxt = txt;
        this.tooltipBg = bg;
        this.tooltipGroup.setVisible(false);
        this.tooltipGroup.setDepth(200); // above all

        this.scene.input.on('pointermove', (pointer) => {
            if (this.tooltipGroup.scene) {
                this.tooltipBg.x = pointer.x + 15;
                this.tooltipBg.y = pointer.y + 15;
                this.tooltipTxt.x = pointer.x + 15 + 4;
                this.tooltipTxt.y = pointer.y + 15 + 4;
            }
        });
    }

    showTooltip(index) {
        if (!this.isOpen && index !== this.handSlotIndex) return;
        const slot = this.slots[index];
        if (slot.type !== BLOCK_TYPES.EMPTY && this.heldItem.amount === 0) {
            const name = BLOCK_NAMES[slot.type] || "Desconhecido";
            this.tooltipTxt.setText(name);
            this.tooltipBg.width = this.tooltipTxt.width + 8;
            this.tooltipGroup.setVisible(true);
        }
    }

    hideTooltip() {
        this.tooltipGroup.setVisible(false);
    }

    checkRecipe() {
        const grid = [];
        let woodCount = 0;
        let otherCount = 0;

        for (let row = 0; row < 3; row++) {
            grid[row] = [];
            for (let col = 0; col < 3; col++) {
                const index = this.craftingStartIndex + row * 3 + col;
                const s = this.slots[index];
                grid[row][col] = s.type;

                if (s.type === BLOCK_TYPES.WOOD && s.amount > 0) woodCount += s.amount;
                else if (s.type !== BLOCK_TYPES.EMPTY && s.amount > 0) otherCount++;
            }
        }

        let outputType = BLOCK_TYPES.EMPTY;
        let outputAmount = 0;
        let matchedRecipeId = null;

        // Recipe 1: 1 Wood -> 4 Planks
        if (woodCount > 0 && otherCount === 0) {
            outputType = BLOCK_TYPES.PLANK;
            outputAmount = 4;
            matchedRecipeId = 'wood_to_plank';
        }
        else {
            matchedRecipeId = this.checkPositionalRecipes(grid);
            if (matchedRecipeId === 'stick') {
                outputType = BLOCK_TYPES.STICK;
                outputAmount = 4;
            } else if (matchedRecipeId === 'stone_sword') {
                outputType = BLOCK_TYPES.STONE_SWORD;
                outputAmount = 1;
            }
        }

        this.currentRecipe = matchedRecipeId;
        this.slots[this.outputSlotIndex].type = outputType;
        this.slots[this.outputSlotIndex].amount = outputAmount;
        this.updateSlotUI(this.outputSlotIndex);
    }

    checkPositionalRecipes(grid) {
        // Find bounding box
        let minR = 3, maxR = -1, minC = 3, maxC = -1;
        let totalItems = 0;

        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                if (grid[r][c] !== BLOCK_TYPES.EMPTY) {
                    minR = Math.min(minR, r);
                    maxR = Math.max(maxR, r);
                    minC = Math.min(minC, c);
                    maxC = Math.max(maxC, c);
                    totalItems++;
                }
            }
        }

        if (totalItems === 0) return null;

        const height = maxR - minR + 1;
        const width = maxC - minC + 1;

        const shape = [];
        for (let r = 0; r < height; r++) {
            shape.push([]);
            for (let c = 0; c < width; c++) {
                shape[r].push(grid[minR + r][minC + c]);
            }
        }

        if (width === 1 && height === 2 && totalItems === 2) {
            if (shape[0][0] === BLOCK_TYPES.PLANK && shape[1][0] === BLOCK_TYPES.PLANK) {
                return 'stick';
            }
        }

        if (width === 1 && height === 3 && totalItems === 3) {
            if (shape[0][0] === BLOCK_TYPES.STONE && shape[1][0] === BLOCK_TYPES.STONE && shape[2][0] === BLOCK_TYPES.STICK) {
                return 'stone_sword';
            }
        }

        return null;
    }

    consumeCraftingMaterials() {
        if (!this.currentRecipe) return;

        if (this.currentRecipe === 'wood_to_plank') {
            let consumed = false;
            for (let i = this.craftingStartIndex; i <= this.craftingEndIndex; i++) {
                const s = this.slots[i];
                if (s.type === BLOCK_TYPES.WOOD && s.amount > 0 && !consumed) {
                    s.amount -= 1;
                    if (s.amount <= 0) s.type = BLOCK_TYPES.EMPTY;
                    consumed = true;
                    this.updateSlotUI(i);
                }
            }
        } else {
            for (let i = this.craftingStartIndex; i <= this.craftingEndIndex; i++) {
                const s = this.slots[i];
                if (s.type !== BLOCK_TYPES.EMPTY && s.amount > 0) {
                    s.amount -= 1;
                    if (s.amount <= 0) s.type = BLOCK_TYPES.EMPTY;
                    this.updateSlotUI(i);
                }
            }
        }

        this.currentRecipe = null;
    }
}
