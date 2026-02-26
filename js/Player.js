import { BLOCK_TYPES, createItemVisual } from './World.js';

export class Player {
    constructor(scene, x, y) {
        this.scene = scene;

        // "Sprite" do jogador (um retângulo azul temporário)
        this.sprite = this.scene.add.rectangle(x, y, 24, 48, 0x0000ff);
        this.scene.physics.add.existing(this.sprite);

        // Tool/Weapon sprite usando o visual do item customizado (assumindo espada de pedra agora)
        this.toolSprite = createItemVisual(scene, x + 12, y, BLOCK_TYPES.STONE_SWORD, 32);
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
            this.facingRight = false;
            moving = true;
        } else if (this.cursors.right.isDown || this.keyD.isDown) {
            this.sprite.body.setVelocityX(speed);
            this.facingRight = true;
            moving = true;
        } else {
            this.sprite.body.setVelocityX(0);
        }

        const isGrounded = this.sprite.body.onFloor() || this.sprite.body.touching.down;

        if ((this.cursors.up.isDown || this.keyW.isDown || this.scene.input.keyboard.addKey('SPACE').isDown) && isGrounded) {
            this.sprite.body.setVelocityY(-450); // Força do pulo
        }

        // Update Tool Sprite position to stick to the player
        if (this.toolSprite.visible) {
            if (this.facingRight) {
                this.toolSprite.x = this.sprite.x + 10;
                this.toolSprite.y = this.sprite.y + 10;
                if (!this.isAttacking) this.toolSprite.angle = 15;
            } else {
                this.toolSprite.x = this.sprite.x - 10;
                this.toolSprite.y = this.sprite.y + 10;
                if (!this.isAttacking) this.toolSprite.angle = -15;
            }
        }
    }

    attack() {
        if (this.isAttacking) return;
        this.isAttacking = true;

        const startAngle = this.facingRight ? 15 : -15;
        const targetAngle = this.facingRight ? 105 : -105;

        this.scene.tweens.add({
            targets: this.toolSprite,
            angle: { from: startAngle, to: targetAngle },
            duration: 150,
            yoyo: true,
            onComplete: () => {
                this.isAttacking = false;
            }
        });
    }
}
