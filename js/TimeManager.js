export class TimeManager {
    constructor(scene, inventory) {
        this.scene = scene;
        this.inventory = inventory;

        // Colors
        this.colorDay = Phaser.Display.Color.HexStringToColor('#87CEEB');
        this.colorSunset = Phaser.Display.Color.HexStringToColor('#FF7F50'); // Coral/Laranja
        this.colorNight = Phaser.Display.Color.HexStringToColor('#000010');
        this.colorSunrise = Phaser.Display.Color.HexStringToColor('#FFD700'); // Gold/Amarelo

        // Cycle Timings in ms
        this.totalCycleDuration = 120000; // 2 min
        this.sunsetStart = 50000; // 50s (Dia -> Pôr do Sol)
        this.nightStart = 60000;  // 60s (Pôr do Sol -> Noite)
        this.sunriseStart = 110000; // 1min 50s (Noite -> Nascer do Sol)

        this.currentTime = 0; // ms
        this.currentPhase = "Dia";

        this.nightCounter = 0;
        this.hasIncrementedNight = false;
    }

    update(delta) {
        this.currentTime += delta;

        // Loop time
        if (this.currentTime >= this.totalCycleDuration) {
            this.currentTime -= this.totalCycleDuration;
            this.hasIncrementedNight = false; // reset for next night
        }

        let startColor, endColor, progress, label;

        if (this.currentTime < this.sunsetStart) {
            // Day
            startColor = this.colorDay;
            endColor = this.colorDay;
            progress = 0;
            label = "Dia";
        } else if (this.currentTime < this.nightStart) {
            // Sunset
            startColor = this.colorDay;
            endColor = this.colorSunset;
            progress = (this.currentTime - this.sunsetStart) / (this.nightStart - this.sunsetStart);
            label = "Pôr do Sol";
        } else if (this.currentTime < this.sunriseStart) {
            // Night

            if (!this.hasIncrementedNight) {
                this.nightCounter++;
                this.hasIncrementedNight = true;
                if (this.inventory && this.inventory.nightLabel) {
                    this.inventory.nightLabel.setText(`Noite: ${this.nightCounter}`);
                }
            }

            // Transition from sunset to night in the first 15s of night for smoothing
            const nightTransitionEnd = this.nightStart + 15000;
            if (this.currentTime < nightTransitionEnd) {
                startColor = this.colorSunset;
                endColor = this.colorNight;
                progress = (this.currentTime - this.nightStart) / 15000;
            } else {
                startColor = this.colorNight;
                endColor = this.colorNight;
                progress = 0;
            }
            label = "Noite";
        } else {
            // Sunrise
            startColor = this.colorNight;
            endColor = this.colorSunrise;
            progress = (this.currentTime - this.sunriseStart) / (this.totalCycleDuration - this.sunriseStart);
            label = "Nascer do Sol";
        }

        const currentColor = Phaser.Display.Color.Interpolate.ColorWithColor(startColor, endColor, 1, progress);

        // Convert the interpolated color back to a format for the camera background
        const colorString = Phaser.Display.Color.GetColor(currentColor.r, currentColor.g, currentColor.b);
        this.scene.cameras.main.setBackgroundColor(colorString);

        if (this.currentPhase !== label) {
            this.currentPhase = label;
            if (this.inventory && this.inventory.timeLabel) {
                this.inventory.timeLabel.setText(`Status: ${this.currentPhase}`);
            }
        }
    }

    isNight() {
        return this.currentTime >= this.sunsetStart && this.currentTime < this.sunriseStart;
    }
}
