export class TimeManager {
    constructor(scene, inventory) {
        this.scene = scene;
        this.inventory = inventory;

        // Custom Colors for Smooth Transitions
        this.colorNight = Phaser.Display.Color.HexStringToColor('#040B16');
        this.colorPink = Phaser.Display.Color.HexStringToColor('#FFB6C1');
        this.colorOrange = Phaser.Display.Color.HexStringToColor('#FF8C00');
        this.colorDay = Phaser.Display.Color.HexStringToColor('#87CEEB');

        this.currentTime = 0; // ms
        this.currentPhase = "Dia";

        this.nightCounter = 0;
        this.hasIncrementedNight = false;

        // Astros
        this.sun = this.scene.add.sprite(-100, 100, 'sun').setDepth(-10);
        this.moon = this.scene.add.sprite(-100, 100, 'moon').setDepth(-10);
    }

    update(delta) {
        this.currentTime += delta;

        if (this.currentTime >= 120000) {
            this.currentTime -= 120000;
            this.hasIncrementedNight = false;
        }

        let currentColorObj;
        let label;

        if (this.currentTime < 6000) {
            // Sunrise (0 - 6s)
            label = " নাসcer do Sol";
            const progress = this.currentTime / 6000;
            currentColorObj = this.interpolateColors([this.colorNight, this.colorPink, this.colorOrange, this.colorDay], progress);
        } else if (this.currentTime < 54000) {
            // Day (6 - 54s)
            label = "Dia";
            currentColorObj = this.colorDay;
        } else if (this.currentTime < 60000) {
            // Sunset (54 - 60s)
            label = "Pôr do Sol";
            const progress = (this.currentTime - 54000) / 6000;
            // FIXED: A função interpolateColors precisa de um array com 4 posições ou a matemática quebra pra 3 stops
            currentColorObj = this.interpolateColors([this.colorDay, this.colorOrange, this.colorPink, this.colorNight], progress);
        } else {
            // Night (60 - 120s)
            label = "Noite";
            currentColorObj = this.colorNight;

            if (!this.hasIncrementedNight) {
                this.nightCounter++;
                this.hasIncrementedNight = true;
                if (this.inventory && this.inventory.nightLabel) {
                    this.inventory.nightLabel.setText(`Noite: ${this.nightCounter}`);
                }
            }
        }

        const colorString = Phaser.Display.Color.GetColor(currentColorObj.r, currentColorObj.g, currentColorObj.b);
        this.scene.cameras.main.setBackgroundColor(colorString);

        if (this.currentPhase !== label) {
            this.currentPhase = label;
            if (this.inventory && this.inventory.timeLabel) {
                this.inventory.timeLabel.setText(`Status: ${this.currentPhase}`);
            }
        }

        // Astros (Sol e Lua) fixos na tela (UI Layer)
        // SetScrollFactor(0) já cuida de ignorar a câmera do mundo, precisamos tratar X/Y relativos
        const screenWidth = this.scene.scale.width;
        const screenHeight = this.scene.scale.height;
        const startX = -50;
        const endX = screenWidth + 50;

        // Dia: 0 a 60000 ms
        if (this.currentTime < 60000) {
            this.sun.setVisible(true);
            this.moon.setVisible(false);

            const astroProgress = this.currentTime / 60000;
            const currentCamX = this.scene.cameras.main.scrollX;
            const currentCamY = this.scene.cameras.main.scrollY;

            this.sun.x = currentCamX + startX + (endX - startX) * astroProgress;
            // Arco: um parabóla simples, y maximo no meio (progress = 0.5)
            const arch = Math.sin(astroProgress * Math.PI); // de 0 a 1 a 0
            // Usando height da tela pra altura da parabola, afixado à camera via scrollY
            this.sun.y = currentCamY + (screenHeight / 2) - (250 * arch);
        }
        // Noite: 60000 a 120000 ms
        else {
            this.sun.setVisible(false);
            this.moon.setVisible(true);

            const astroProgress = (this.currentTime - 60000) / 60000;
            const currentCamX = this.scene.cameras.main.scrollX;
            const currentCamY = this.scene.cameras.main.scrollY;

            this.moon.x = currentCamX + startX + (endX - startX) * astroProgress;
            const arch = Math.sin(astroProgress * Math.PI);
            this.moon.y = currentCamY + (screenHeight / 2) - (250 * arch);
        }
    }

    interpolateColors(colorsArray, progress) {
        if (progress <= 0) return colorsArray[0];
        if (progress >= 1) return colorsArray[colorsArray.length - 1];

        const segments = colorsArray.length - 1;
        const scaledProgress = progress * segments;
        const index = Math.floor(scaledProgress);
        const t = scaledProgress - index;

        return Phaser.Display.Color.Interpolate.ColorWithColor(colorsArray[index], colorsArray[index + 1], 1, t);
    }

    isNight() {
        return this.currentTime >= 60000;
    }
}
