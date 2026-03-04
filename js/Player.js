import { BLOCK_TYPES, createItemVisual } from './World.js';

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
        // SetSize em Arcade afeta os pixels reais independentemente da renderização em v3, mas pra garantir:
        this.sprite.body.setSize(24 / this.baseScale, 48 / this.baseScale);
        // Offset is dynamic in update() based on direction

        // Tool/Weapon sprite usando o visual do item customizado (mantendo a proporção da espada)
        this.toolSprite = this.scene.add.image(0, 0, 'sword_stone').setOrigin(0.5, 1);
        // Escala proporcional da espada baseada na largura (ex: max 16px largura pra mão), e Aumentada em exatos 3x
        const toolScale = (16 / this.toolSprite.width) * 3;
        this.toolSprite.setScale(toolScale);
        this.baseToolScale = toolScale;

        this.toolSprite.setVisible(false);
        this.toolSprite.setDepth(10); // Display in front of player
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

        // Fase 4: Sobrevivência
        this.hp = 3;
        this.isInvulnerable = false;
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
            }
        });
    }

    update() {
        const speed = 160;
        let moving = false;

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

        // Update Tool Sprite position to stick to the toolAnchor global matrix
        if (this.toolSprite.visible) {
            const matrix = this.toolAnchor.getWorldTransformMatrix();
            const flipMult = this.facingRight ? 1 : -1;

            // Puxar a espada alguns pixels para trás e ajustar altura (offset)
            const offsetX = 12 * flipMult;
            const offsetY = 5;

            this.toolSprite.setPosition(matrix.tx + offsetX, matrix.ty + offsetY);
            this.toolSprite.scaleX = flipMult * this.baseToolScale;
            this.toolSprite.scaleY = this.baseToolScale;

            if (!this.isAttacking) {
                this.toolSprite.angle = 0;
            }
        }
    }

    attack() {
        if (this.isAttacking) return;
        this.isAttacking = true;

        const startAngle = 0;
        const endAngle = this.facingRight ? 90 : -90;

        this.scene.tweens.add({
            targets: this.toolSprite,
            angle: { from: startAngle, to: endAngle },
            duration: 150,
            yoyo: true,
            onComplete: () => {
                this.isAttacking = false;
            }
        });
    }
}
