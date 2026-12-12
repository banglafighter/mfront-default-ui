import type {Area} from "react-easy-crop";


export class CameraUtil {

    static async openCamera(deviceId?: string): Promise<MediaStream> {
        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error("Camera access requires HTTPS or localhost")
        }

        return navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
                width: {ideal: 1920},
                height: {ideal: 1080},
                frameRate: {ideal: 30},
                ...(deviceId ? {
                    deviceId: {exact: deviceId}
                } : {
                    facingMode: {ideal: "user"}
                })
            }
        })
    }


    static async getDevices(): Promise<MediaDeviceInfo[]> {
        const devices = await navigator.mediaDevices.enumerateDevices()

        return devices.filter(device => device.kind === "videoinput")
    }


    static stopCamera(stream?: MediaStream | null) {
        stream?.getTracks().forEach(track => track.stop())
    }


    static capture(video: HTMLVideoElement): string {
        if (!video.videoWidth || !video.videoHeight) {
            throw new Error("Camera is not ready")
        }

        const canvas = document.createElement("canvas")

        canvas.width = video.videoWidth
        canvas.height = video.videoHeight

        const context = canvas.getContext("2d")

        if (!context) {
            throw new Error("Canvas is not supported")
        }

        context.drawImage(video, 0, 0)

        return canvas.toDataURL("image/png")
    }


    static async crop(
        imageSrc: string,
        area: Area,
        width: number,
        height: number,
        quality = 0.92,
        fileName = "photo.jpg"
    ): Promise<File> {

        if (!Number.isInteger(width) || !Number.isInteger(height) ||
            width <= 0 || height <= 0 ||
            area.width <= 0 || area.height <= 0 ||
            !Number.isFinite(quality) || quality < 0 || quality > 1) {
            throw new Error("Invalid image configuration")
        }

        const image = new Image()

        image.src = imageSrc

        await image.decode()

        const canvas = document.createElement("canvas")

        canvas.width = width
        canvas.height = height

        const context = canvas.getContext("2d")

        if (!context) {
            throw new Error("Canvas is not supported")
        }

        context.imageSmoothingEnabled = true
        context.imageSmoothingQuality = "high"

        context.drawImage(
            image,
            area.x,
            area.y,
            area.width,
            area.height,
            0,
            0,
            width,
            height
        )

        const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
                blob => {
                    if (blob) {
                        resolve(blob)
                    } else {
                        reject(new Error("Failed to generate image"))
                    }
                },
                "image/jpeg",
                quality
            )
        })

        return new File([blob], fileName, {
            type: "image/jpeg",
            lastModified: Date.now()
        })
    }
}