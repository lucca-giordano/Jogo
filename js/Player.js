import { BLOCK_TYPES, BLOCK_PLACEABLE, createItemVisual } from './World.js';

export class Player {
    constructor(scene, x, y) {
        this.scene = scene;

        // "Sprite" do jogador (Container)
        this.sprite = this.scene.add.container(x, y);

        this.p_body = this.scene.add.image(0, 0, 'p_body');
        const bodyH = this.p_body.displayHeight;

        this.p_head = this.scene.add.image(0, 0, 'p_head');
        this.p_head.y = -bodyH / 2 - this.p_head.displayHeight / 2 + 4;

        this.p_leg = this.scene.add.image(0, 0, 'p_leg').setOrigin(0.5, 0);
        this.p_leg.y = bodyH / 2 - 4;

        this.p_arm_image = this.scene.add.image(0, 0, 'p_arm').setOrigin(0.5, 0.1);
        this.toolAnchor = this.scene.add.sprite(0, this.p_arm_image.displayHeight * 0.9, null).setVisible(false);
        this.p_arm = this.scene.add.container(0, -bodyH / 2 + 4, [this.p_arm_image, this.toolAnchor]);

        this.sprite.add([this.p_leg, this.p_body, this.p_head, this.p_arm]);

        // Ajuste de Escala Global do Personagem (~64px altura)
        // A arte original original pode ter cerca de 130px. Ajustamos pra ~0.5.
        const scaleFactor = 64 / (this.p_head.displayHeight + bodyH + this.p_leg.displayHeight - 8);
        this.sprite.setScale(scaleFactor);
        this.baseScale = scaleFactor;

        this.scene.physics.add.existing(this.sprite);

        // Recalculando Hitbox com a nova escala (24x48 lógicos na escala afetada)
        this.sprite.body.setSize(24 / this.baseScale, 48 / this.baseScale);

        // Tool/Weapon visual usando o visual do item customizado (container)
        this.currentHandType = null;
        this.currentHandType = null;
        this.toolVisual = null;
        // Fator de escala base padrão (2x o tamanho visual de 16px)
        this.defaultToolScale = 2;
        this.baseToolScale = this.defaultToolScale;

        this.facingRight = true;
        this.isAttacking = false;

        this.sprite.body.setCollideWorldBounds(true);
        this.sprite.body.setGravityY(400); // Gravidade extra para o pulo ficar melhor

        this.cursors = this.scene.input.keyboard.createCursorKeys();

        // Teclas W, A, D para movimento alternativo
        this.keyA = this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
        this.keyD = this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
        this.keyW = this.scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);

        // Animação de andar (Tween Procedural)
        this.walkTweenLeg = this.scene.tweens.add({
            targets: this.p_leg,
            angle: { from: -15, to: 15 },
            duration: 250,
            yoyo: true,
            repeat: -1
        });

        this.walkTweenLeg.pause();

        // Fase 4: Sobrevivência (HP, Hunger)
        this.hp = 3;
        this.isInvulnerable = false;

        this.hunger = 3.0;
        this.hungerTimer = 0;
        this.regenTimer = 0;
    }

    takeDamage(inventory) {
        if (this.isInvulnerable || this.hp <= 0) return;

        this.hp--;
        inventory.setHP(this.hp); // Atualiza os corações

        if (this.hp <= 0) {
            // Se morreu de vez, passamos pro game lidar com restart
            this.scene.scene.restart();
            return;
        }

        // Entra em frame de invulnerabilidade (i-frames)
        this.isInvulnerable = true;

        // Tween de piscar
        this.scene.tweens.add({
            targets: this.sprite,
            alpha: 0.2, // fica meio transparente
            duration: 150,
            yoyo: true, // volta ao alpha normal (1)
            repeat: 5,  // 150 * 2 * 5 aprox 1500ms
            onComplete: () => {
                this.sprite.alpha = 1;
                this.isInvulnerable = false;
                if (!this.isAttacking) {
                    this.toolVisual.angle = 0;
                }
            }
        });
    }

    updateSurvivalCounters(delta, inventory) {
        // Degradação da fome: -0.5 a cada 30 segundos (30000ms)
        this.hungerTimer += delta;
        if (this.hungerTimer >= 30000) {
            this.hungerTimer -= 30000;
            if (this.hunger > 0) {
                this.hunger = Math.max(0, this.hunger - 0.5);
                if (inventory.setHunger) {
                    inventory.setHunger(this.hunger);
                }
            }
        }

        // Regeneração de Vida: +1 a cada 15 segundos se Fome == 3.0
        if (this.hunger === 3.0 && this.hp < 3) {
            this.regenTimer += delta;
            if (this.regenTimer >= 15000) {
                this.regenTimer -= 15000;
                this.hp++;
                if (inventory.setHP) {
                    inventory.setHP(this.hp);
                }
            }
        } else {
            // Zera o progresso de regeneração caso tome dano, tenha a fome reduzida, ou vida cheia
            this.regenTimer = 0;
        }
    }

    update(delta, inventory) {
        const speed = 160;
        let moving = false;

        this.updateSurvivalCounters(delta, inventory);

        // Fixed velocity approach helps avoid physics slipping
        if (this.cursors.left.isDown || this.keyA.isDown) {
            this.sprite.body.setVelocityX(-speed);
            this.sprite.scaleX = this.baseScale;
            this.facingRight = false;
            moving = true;
        } else if (this.cursors.right.isDown || this.keyD.isDown) {
            this.sprite.body.setVelocityX(speed);
            this.sprite.scaleX = -this.baseScale;
            this.facingRight = true;
            moving = true;
        } else {
            this.sprite.body.setVelocityX(0);
        }

        const isGrounded = this.sprite.body.onFloor() || this.sprite.body.touching.down;

        if (moving && isGrounded) {
            if (this.walkTweenLeg.isPaused()) {
                this.walkTweenLeg.resume();
            }
            this.p_arm.angle = -this.p_leg.angle; // Movimentos exatos e opostos
        } else {
            this.walkTweenLeg.pause();
            this.p_leg.angle = 0;
            this.p_arm.angle = 0;
        }

        if ((this.cursors.up.isDown || this.keyW.isDown || this.scene.input.keyboard.addKey('SPACE').isDown) && isGrounded) {
            this.sprite.body.setVelocityY(-450); // Força do pulo
        }

        // Hitbox dinâmico baseado no flip
        if (this.facingRight) {
            this.sprite.body.setOffset(12 / this.baseScale, -24 / this.baseScale);
        } else {
            this.sprite.body.setOffset(-12 / this.baseScale, -24 / this.baseScale);
        }

        // Update Tool Visual position to stick to the toolAnchor global matrix
        if (this.toolVisual) {
            const matrix = this.toolAnchor.getWorldTransformMatrix();
            const flipMult = this.facingRight ? 1 : -1;

            // Puxar a visualização alguns pixels para trás e ajustar altura (offset)
            const offsetX = 12 * flipMult;
            const offsetY = 5;

            this.toolVisual.setPosition(matrix.tx + offsetX, matrix.ty + offsetY);
            this.toolVisual.scaleX = flipMult * this.baseToolScale;
            this.toolVisual.scaleY = this.baseToolScale;

            if (!this.isAttacking) {
                this.toolVisual.angle = 0;
            }
        }
    }

    updateTool(handType) {
        if (this.currentHandType === handType) return;
        this.currentHandType = handType;

        if (this.toolVisual) {
            this.toolVisual.destroy();
            this.toolVisual = null;
        }

        if (handType === BLOCK_TYPES.EMPTY) {
            return;
        }

        // Tamanho visual base = 16px (metade do tamanho de um bloco no Mundo)
        this.toolVisual = createItemVisual(this.scene, 0, 0, handType, 16);
        this.toolVisual.setDepth(10); // Display in front of player

        // --- Verificação de Escala ---
        // Se for um bloco colocável ou uma maçã centralizada, a escala reduz 50% para caber na mão legal
        if (BLOCK_PLACEABLE[handType] || handType === BLOCK_TYPES.APPLE) {
            this.baseToolScale = 1; // 50% menor em vista do default 2
        } else {
            this.baseToolScale = this.defaultToolScale; // 2x
        }

        // Ajuste no pivô da textura interna para ficar como se tivesse sendo segurado
        const inner = this.toolVisual.first;
        if (inner) {
            if (handType === BLOCK_TYPES.STONE_SWORD) {
                inner.setOrigin(0.5, 1);
            } else {
                // Blocos e itens genéricos ficam centralizados
                inner.setOrigin(0.5, 0.5);
            }
        }
    }

    attack() {
        if (this.isAttacking || !this.toolVisual) return;
        this.isAttacking = true;

        const startAngle = 0;
        const endAngle = this.facingRight ? 90 : -90;

        this.scene.tweens.add({
            targets: this.toolVisual,
            angle: { from: startAngle, to: endAngle },
            duration: 150,
            yoyo: true,
            onComplete: () => {
                this.isAttacking = false;
            }
        });
    }

    eatApple(inventory) {
        if (this.hunger < 3.0) {
            this.hunger = Math.min(3.0, this.hunger + 1.0);

            if (inventory && inventory.setHunger) {
                inventory.setHunger(this.hunger);
            }

            // Comer maçã zera temporariamente o declínio de fome pra ser "justo"
            this.hungerTimer = 0;

            return true; // Sucedeu em comer
        }
        return false; // Fome cheia, não gasta a maça
    }
}
