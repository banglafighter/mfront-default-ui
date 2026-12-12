import {
    mmReactUseEffect,
    mmReactUseRef,
    mmReactUseState
} from "mmcore";
import {WebCameraProps} from "mmcore-ui";
import {
    Badge,
    Button,
    Card,
    CardAction,
    CardBody,
    CardFooter,
    CardHeader,
    CardSubTitle,
    CardTitle,
    Image,
    Loader,
    SelectField,
    Separator
} from "mfront-ui";
import {_t} from "mfront";
import {
    CameraIcon,
    CheckIcon,
    RotateCcwIcon,
    ZoomInIcon,
    ZoomOutIcon,
    XIcon,
    CropIcon,
    FlipHorizontal2Icon
} from "lucide-react";
import Cropper from "react-easy-crop";
import type {Area, Point} from "react-easy-crop";
import {mergeWind} from "../common/tailwind-utils";
import {CameraUtil} from "../common/camera-util";


export function DefaultCamera({
    width = 600,
    height = 800,
    quality = 0.92,
    fileName = "photo.jpg",
    preferredCamera = "Brio",
    autoStart = true,
    mirrorPreview = true,
    disabled = false,

    showHeader = true,
    showFooter = true,
    showInstructions = true,
    showPhotoInformation = true,

    title = _t("Capture Photo"),
    subtitle = _t("Position your face inside the frame."),
    cropSubtitle = _t("Adjust your photo inside the frame."),
    previewSubtitle = _t("Review your photo before confirming."),
    confirmedSubtitle = _t("Photo confirmed successfully."),
    instructions = _t("Keep your face straight and look at the camera."),

    className,
    onCapture,
    onCancel,
    onError
}: WebCameraProps) {

    const videoRef = mmReactUseRef<HTMLVideoElement>(null)
    const streamRef = mmReactUseRef<MediaStream | null>(null)
    const mountedRef = mmReactUseRef(false)
    const requestRef = mmReactUseRef(0)
    const processingRef = mmReactUseRef(false)
    const previewUrlRef = mmReactUseRef("")

    const [devices, setDevices] = mmReactUseState<MediaDeviceInfo[]>([])
    const [deviceId, setDeviceId] = mmReactUseState("")
    const [mirrored, setMirrored] = mmReactUseState(mirrorPreview)

    const [capturedImage, setCapturedImage] = mmReactUseState("")
    const [previewImage, setPreviewImage] = mmReactUseState("")
    const [photo, setPhoto] = mmReactUseState<File | null>(null)
    const [confirmed, setConfirmed] = mmReactUseState(false)

    const [crop, setCrop] = mmReactUseState<Point>({x: 0, y: 0})
    const [zoom, setZoom] = mmReactUseState(1)
    const [croppedArea, setCroppedArea] = mmReactUseState<Area | null>(null)

    const [ready, setReady] = mmReactUseState(false)
    const [loading, setLoading] = mmReactUseState(false)
    const [processing, setProcessing] = mmReactUseState(false)
    const [error, setError] = mmReactUseState("")
    const [resolution, setResolution] = mmReactUseState("")


    function handleError(error: unknown) {
        const exception = error instanceof Error
            ? error
            : new Error(String(error))

        setError(exception.message)
        onError?.(exception)
    }


    function releaseCamera() {
        CameraUtil.stopCamera(streamRef.current)

        streamRef.current = null

        if (videoRef.current) {
            videoRef.current.srcObject = null
        }
    }


    function stopCamera() {
        requestRef.current++

        releaseCamera()

        setReady(false)
        setLoading(false)
    }


    function clearPreview() {
        if (previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current)
            previewUrlRef.current = ""
        }

        setPreviewImage("")
        setPhoto(null)
        setConfirmed(false)
    }


    async function startCamera(selectedDeviceId?: string) {
        if (disabled) return

        stopCamera()

        const requestId = requestRef.current

        const isActive = () =>
            mountedRef.current &&
            requestRef.current === requestId

        setLoading(true)
        setError("")
        setResolution("")

        try {
            let stream = await CameraUtil.openCamera(selectedDeviceId)

            if (!isActive()) {
                CameraUtil.stopCamera(stream)
                return
            }

            streamRef.current = stream

            const cameraDevices = await CameraUtil.getDevices()

            if (!isActive()) return

            const preferredDevice = !selectedDeviceId && preferredCamera
                ? cameraDevices.find(device =>
                    device.label.toLowerCase().includes(
                        preferredCamera.toLowerCase()
                    )
                )
                : undefined

            if (
                preferredDevice &&
                stream.getVideoTracks()[0]?.getSettings().deviceId !== preferredDevice.deviceId
            ) {
                releaseCamera()

                stream = await CameraUtil.openCamera(
                    preferredDevice.deviceId
                )

                if (!isActive()) {
                    CameraUtil.stopCamera(stream)
                    return
                }

                streamRef.current = stream
            }

            const video = videoRef.current

            if (!video) {
                throw new Error("Video element is unavailable")
            }

            video.srcObject = stream

            await video.play()

            if (!isActive()) return

            const settings = stream.getVideoTracks()[0]?.getSettings()

            setDevices(cameraDevices)
            setDeviceId(settings?.deviceId || "")
            setResolution(`${video.videoWidth} × ${video.videoHeight}`)
            setReady(true)

        } catch (error) {
            if (isActive()) {
                releaseCamera()
                handleError(error)
            }
        } finally {
            if (isActive()) {
                setLoading(false)
            }
        }
    }


    mmReactUseEffect(() => {
        mountedRef.current = true

        return () => {
            mountedRef.current = false
            requestRef.current++

            releaseCamera()

            if (previewUrlRef.current) {
                URL.revokeObjectURL(previewUrlRef.current)
                previewUrlRef.current = ""
            }
        }
    }, [])


    mmReactUseEffect(() => {
        if (disabled) {
            stopCamera()
        } else if (autoStart && !capturedImage) {
            void startCamera()
        }
    }, [disabled, autoStart])


    mmReactUseEffect(() => {
        setMirrored(mirrorPreview)
    }, [mirrorPreview])


    function capturePhoto() {
        if (!ready || disabled || !videoRef.current) return

        try {
            const image = CameraUtil.capture(videoRef.current)

            clearPreview()

            setCapturedImage(image)
            setCroppedArea(null)
            setCrop({x: 0, y: 0})
            setZoom(1)
            setError("")

            stopCamera()

        } catch (error) {
            handleError(error)
        }
    }


    function retakePhoto() {
        if (processingRef.current || disabled) return

        clearPreview()

        setCapturedImage("")
        setCroppedArea(null)
        setCrop({x: 0, y: 0})
        setZoom(1)
        setError("")

        void startCamera(deviceId || undefined)
    }


    async function applyCrop(useImmediately = false) {
        if (
            !capturedImage ||
            !croppedArea ||
            processingRef.current ||
            disabled
        ) return

        processingRef.current = true

        setProcessing(true)
        setError("")

        try {
            const file = await CameraUtil.crop(
                capturedImage,
                croppedArea,
                width,
                height,
                quality,
                fileName
            )

            if (!mountedRef.current) return

            clearPreview()

            const url = URL.createObjectURL(file)

            previewUrlRef.current = url

            setPhoto(file)
            setPreviewImage(url)

            if (useImmediately) {
                await onCapture(file)

                if (mountedRef.current) {
                    setConfirmed(true)
                }
            }

        } catch (error) {
            if (mountedRef.current) {
                handleError(error)
            }
        } finally {
            processingRef.current = false

            if (mountedRef.current) {
                setProcessing(false)
            }
        }
    }


    function editCrop() {
        if (processingRef.current || disabled) return

        clearPreview()
        setError("")
    }


    async function confirmPhoto() {
        if (!photo || confirmed || processingRef.current || disabled) return

        processingRef.current = true

        setProcessing(true)
        setError("")

        try {
            await onCapture(photo)

            if (mountedRef.current) {
                setConfirmed(true)
            }

        } catch (error) {
            if (mountedRef.current) {
                handleError(error)
            }
        } finally {
            processingRef.current = false

            if (mountedRef.current) {
                setProcessing(false)
            }
        }
    }


    function cancel() {
        if (processingRef.current) return

        stopCamera()
        clearPreview()

        setCapturedImage("")
        setCroppedArea(null)
        setError("")

        onCancel?.()
    }


    const renderCameraSelector = () => {
        if (capturedImage || !devices.length) return null

        return (
            <SelectField
                name={"cameraDevice"}
                label={_t("Camera")}
                options={devices.map((device, index) => ({
                    value: device.deviceId,
                    label: device.label || `Camera ${index + 1}`
                }))}
                labelKey={"label"}
                valueKey={"value"}
                defaultValue={deviceId}
                showClear={false}
                isSearchable={false}
                className={mergeWind(
                    (disabled || loading) &&
                    "pointer-events-none opacity-50"
                )}
                onChange={event => {
                    if (!disabled && !loading) {
                        void startCamera(event.target.value)
                    }
                }}
            />
        )
    }


    const renderCamera = () => {
        return (
            <div
                className={"absolute inset-0"}
                style={{
                    display: capturedImage ? "none" : "block"
                }}
            >
                <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className={"size-full object-cover object-center"}
                    style={{transform: mirrored ? "scaleX(-1)" : "none"}}
                />

                {ready && (
                    <>
                        <div className={"absolute inset-0 flex items-center justify-center pointer-events-none"}>

                            <div
                                className={"absolute inset-2 border border-white/80"}
                            >
                                <div className={"absolute -top-px -left-px size-5 border-t-3 border-l-3 border-white"}/>

                                <div className={"absolute -top-px -right-px size-5 border-t-3 border-r-3 border-white"}/>

                                <div className={"absolute -bottom-px -left-px size-5 border-b-3 border-l-3 border-white"}/>

                                <div className={"absolute -bottom-px -right-px size-5 border-b-3 border-r-3 border-white"}/>
                            </div>

                        </div>

                        <div className={"absolute top-3 left-3"}>
                            <Badge variant={"success"}>
                                {_t("LIVE")}
                            </Badge>
                        </div>

                        <div className={"absolute top-3 right-3 z-10"}>
                            <Button
                                type={"button"}
                                variant={"ghost"}
                                size={"iconSm"}
                                disabled={disabled}
                                className={mergeWind(
                                    "bg-black/50 text-white hover:bg-black/70 hover:text-white",
                                    mirrored && "bg-black/80"
                                )}
                                title={mirrored ? _t("Disable mirror") : _t("Enable mirror")}
                                aria-label={_t("Toggle camera mirror")}
                                aria-pressed={mirrored}
                                onClick={() => {
                                    setMirrored(previous => !previous)
                                }}
                            >
                                <FlipHorizontal2Icon size={16}/>
                            </Button>
                        </div>

                        <div className={"absolute bottom-3 right-3 text-xs text-white"}>
                            {resolution}
                        </div>
                    </>
                )}

                {loading && (
                    <div className={"absolute inset-0 flex flex-col items-center justify-center gap-2 text-white"}>

                        <Loader size={"lg"}/>

                        <span className={"text-sm"}>
                            {_t("Starting camera...")}
                        </span>

                    </div>
                )}

                {!ready && !loading && (
                    <div className={"absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/70"}>

                        <CameraIcon size={48}/>

                        <span className={"text-sm"}>
                            {_t("Camera is not active")}
                        </span>

                    </div>
                )}
            </div>
        )
    }


    const renderCropper = () => {
        if (!capturedImage || previewImage) return null

        return (
            <div className={mergeWind(
                "absolute inset-0",
                (processing || disabled) && "pointer-events-none"
            )}>
                <Cropper
                    image={capturedImage}
                    crop={crop}
                    zoom={zoom}
                    aspect={width / height}
                    objectFit={"cover"}
                    minZoom={1}
                    maxZoom={3}
                    cropShape={"rect"}
                    showGrid={true}
                    onCropChange={setCrop}
                    onZoomChange={setZoom}
                    onCropAreaChange={(_, pixels) => {
                        setCroppedArea(pixels)
                    }}
                />
            </div>
        )
    }


    const renderPreview = () => {
        if (!previewImage) return null

        return (
            <div className={"absolute inset-0 flex items-center justify-center"}>

                <Image
                    src={previewImage}
                    alt={_t("Captured photo")}
                    ratio={`${width}/${height}`}
                    shape={"rounded"}
                    isDirectLoading={true}
                    className={"size-full"}
                />

            </div>
        )
    }


    const renderZoom = () => {
        if (!capturedImage || previewImage) return null

        return (
            <div className={"flex items-center gap-3"}>

                <ZoomOutIcon
                    size={18}
                    className={"text-muted-foreground"}
                />

                <input
                    type={"range"}
                    min={1}
                    max={3}
                    step={0.01}
                    value={zoom}
                    disabled={processing || disabled}
                    aria-label={_t("Zoom")}
                    onChange={event => {
                        setZoom(Number(event.target.value))
                    }}
                    className={"w-full cursor-pointer accent-primary"}
                />

                <ZoomInIcon
                    size={18}
                    className={"text-muted-foreground"}
                />

                <span className={"min-w-10 text-right text-xs text-muted-foreground"}>
                    {Math.round(zoom * 100)}%
                </span>

            </div>
        )
    }


    const renderPhotoInformation = () => {
        if (!showPhotoInformation || !photo || !previewImage) return null

        return (
            <div className={"flex items-center justify-center flex-wrap gap-2 text-xs text-muted-foreground"}>

                <Badge variant={"success"}>
                    <CheckIcon size={12}/>
                    {confirmed ? _t("Photo confirmed") : _t("Photo ready")}
                </Badge>

                <span>{width} × {height} px</span>

                <span>·</span>

                <span>JPEG</span>

                <span>·</span>

                <span>{Math.round(photo.size / 1024)} KB</span>

            </div>
        )
    }


    const renderCameraActions = () => {
        if (capturedImage) return null

        return (
            <Button
                type={"button"}
                variant={"primary"}
                disabled={disabled || loading}
                onClick={() => {
                    if (ready) {
                        capturePhoto()
                    } else {
                        void startCamera(deviceId || undefined)
                    }
                }}
            >
                {loading ? (
                    <Loader size={"sm"}/>
                ) : (
                    <CameraIcon size={16}/>
                )}

                {loading
                    ? _t("Starting...")
                    : ready
                        ? _t("Capture")
                        : _t("Start Camera")
                }
            </Button>
        )
    }


    const renderCropActions = () => {
        if (!capturedImage || previewImage) return null

        return (
            <>
                <Button
                    type={"button"}
                    size={"sm"}
                    className={"flex-1 whitespace-nowrap px-2 gap-1"}
                    variant={"outline"}
                    disabled={processing || disabled}
                    onClick={retakePhoto}
                >
                    <RotateCcwIcon size={14}/>
                    {_t("Retake")}
                </Button>

                <Button
                    type={"button"}
                    size={"sm"}
                    className={"flex-1 whitespace-nowrap px-2 gap-1"}
                    variant={"outline"}
                    disabled={!croppedArea || processing || disabled}
                    onClick={() => applyCrop()}
                >
                    <CropIcon size={14}/>

                    {_t("Apply Crop")}
                </Button>
                <Button
                    type={"button"}
                    size={"sm"}
                    className={"flex-1 whitespace-nowrap px-2 gap-1"}
                    variant={"primary"}
                    disabled={!croppedArea || processing || disabled}
                    onClick={() => applyCrop(true)}
                >
                    {processing ? (
                        <Loader size={"sm"}/>
                    ) : (
                        <CheckIcon size={14}/>
                    )}

                    {_t("Crop & Use")}
                </Button>
            </>
        )
    }


    const renderPreviewActions = () => {
        if (!previewImage) return null

        return (
            <>
                <Button
                    type={"button"}
                    size={"sm"}
                    className={"flex-1 whitespace-nowrap px-2 gap-1"}
                    variant={"outline"}
                    disabled={processing || disabled}
                    onClick={retakePhoto}
                >
                    <RotateCcwIcon size={14}/>
                    {_t("Retake")}
                </Button>

                <Button
                    type={"button"}
                    size={"sm"}
                    className={"flex-1 whitespace-nowrap px-2 gap-1"}
                    variant={"outline"}
                    disabled={processing || disabled}
                    onClick={editCrop}
                >
                    <CropIcon size={14}/>
                    {_t("Edit Crop")}
                </Button>

                <Button
                    type={"button"}
                    size={"sm"}
                    className={"flex-1 whitespace-nowrap px-2 gap-1"}
                    variant={"primary"}
                    disabled={!photo || confirmed || processing || disabled}
                    onClick={confirmPhoto}
                >
                    {processing ? (
                        <Loader size={"sm"}/>
                    ) : (
                        <CheckIcon size={14}/>
                    )}

                    {confirmed ? _t("Photo Used") : _t("Use Photo")}
                </Button>
            </>
        )
    }


    const getSubtitle = () => {
        if (previewImage) {
            return confirmed ? confirmedSubtitle : previewSubtitle
        }

        if (capturedImage) {
            return cropSubtitle
        }

        return subtitle
    }


    return (
        <Card className={mergeWind("w-full min-w-0 gap-3 py-3", className)}>

            {showHeader && (title || getSubtitle() || onCancel) && (
                <>
                    <CardHeader className={"px-3"}>

                        {title && (
                            <CardTitle>
                                <div className={"flex items-center gap-2"}>
                                    <CameraIcon size={20}/>
                                    {title}
                                </div>
                            </CardTitle>
                        )}

                        {getSubtitle() && (
                            <CardSubTitle>
                                {getSubtitle()}
                            </CardSubTitle>
                        )}

                        {onCancel && (
                            <CardAction>
                                <Button
                                    type={"button"}
                                    variant={"ghost"}
                                    size={"iconSm"}
                                    disabled={processing}
                                    aria-label={_t("Cancel")}
                                    onClick={cancel}
                                >
                                    <XIcon size={16}/>
                                </Button>
                            </CardAction>
                        )}

                    </CardHeader>

                    <Separator/>
                </>
            )}

            <CardBody className={"flex flex-col gap-3 px-3"}>

                {renderCameraSelector()}

                <div
                    className={"relative w-full min-w-0 overflow-hidden rounded-md bg-black"}
                    style={{aspectRatio: `${width}/${height}`}}
                >

                    {renderCamera()}

                    {renderCropper()}

                    {renderPreview()}

                </div>

                {renderZoom()}

                {renderPhotoInformation()}

                {showInstructions && instructions && !capturedImage && ready && (
                    <div className={"text-center text-xs text-muted-foreground"}>
                        {instructions}
                    </div>
                )}

                {error && (
                    <div
                        className={"rounded-md border border-danger/30 bg-danger/10 p-2 text-sm text-danger"}
                        role={"alert"}
                    >
                        {error}
                    </div>
                )}

            </CardBody>

            {showFooter && (
                <>
                    <Separator/>
                    <CardFooter className={mergeWind("flex justify-end gap-1.5 px-2", capturedImage && !onCancel ? "flex-nowrap" : "flex-wrap")}>
                        {onCancel && (
                            <Button
                                type={"button"}
                                variant={"ghost"}
                                disabled={processing}
                                onClick={cancel}
                            >
                                {_t("Cancel")}
                            </Button>
                        )}

                        {renderCameraActions()}
                        {renderCropActions()}
                        {renderPreviewActions()}
                    </CardFooter>
                </>
            )}

        </Card>
    )
}
