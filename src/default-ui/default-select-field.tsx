import {FieldValueType, WebSelectFieldProps} from "mmcore-ui";
import {
    MixType, MMReactChangeEvent, mmReactUseCallback,
    mmReactUseEffect, mmReactUseMemo, mmReactUseRef, mmReactUseState
} from "mmcore";
import {Loader, setSelectElementElementVirtualRef, UICommonUtil, useFieldHelper} from "mfront-ui";
import {DefaultInputFrame} from "./default-input-frame";
import {_t} from "mfront";
import Select, {MultiValue, SingleValue, components} from "react-select";
import {mergeWind} from "mfront-default-ui";
import {ChevronDownIcon, Loader as LoaderIcon, XIcon} from "lucide-react";


export function DefaultSelectField({options, labelKey, valueKey, multiple, customOption, defaultValue, createNewItem, loadNewItem, placeholder, emptyOptionContent = "No options", name, className, label, labelNext, required, errorText, hintsText, isError, inputClassName, id, onChange, engine, loadUrlItem, createTagOptions, searchKeys, showClear = true, isTagMode = false, isSearchable = true, ...props}: WebSelectFieldProps) {
    const reactSelectRef = mmReactUseRef<any>(null);

    const [dynamicOptions, setDynamicOptions] = mmReactUseState<Record<string, MixType>[]>(() => {
        if (engine) {
            return engine.getSelectOptionCache(name)
        }
        return []
    })
    const [isLoading, setLoading] = mmReactUseState<boolean>(false)
    const [searchText, setSearchText] = mmReactUseState<any>('')
    const [selectedValue, setSelectedValue] = mmReactUseState<FieldValueType>(() => {
        if (engine) {
            return engine.getFieldValue(name)
        }
        return defaultValue
    })

    const {fieldRef, handleChange} = useFieldHelper<HTMLSelectElement>({name, defaultValue, engine, onChange})
    const {gridItemProps} = UICommonUtil.extractGridItemProps(props as Record<string, MixType>)


    mmReactUseEffect(() => {
        if (engine) {
            engine.setSelectOptionCache(name, dynamicOptions)
        }
    }, [dynamicOptions, engine, name]);

    mmReactUseEffect(() => {
        if (loadUrlItem) {
            let active = true

            loadUrlItem(defaultValue).then((items: Record<string, MixType>[]) => {
                if (active && items) {
                    setDynamicOptions(items)
                }
            })

            return () => {
                active = false
            }
        }
    }, [loadUrlItem, defaultValue]);

    const selectOptions = mmReactUseMemo(() => {
        const uniqueMap = new Map();
        const formatOption = (item: Record<string, MixType>) => ({
            value: item[valueKey],
            label: customOption ? customOption(item, labelKey, valueKey, options) : String(item[labelKey]),
            raw: item
        });

        [...dynamicOptions, ...options].forEach(item => {
            if (item && item[valueKey] !== undefined) {
                uniqueMap.set(String(item[valueKey]), formatOption(item));
            }
        });
        return Array.from(uniqueMap.values());
    }, [dynamicOptions, options, valueKey, labelKey, customOption])

    const setSelectExistingValue = mmReactUseCallback((value: FieldValueType) => {
        setSelectedValue(value)

        if (
            value === undefined ||
            value === null ||
            value === ""
        ) {
            return
        }

        if (isTagMode && !selectOptions.length && createTagOptions) {
            createTagOptions(value, (newOptions: Array<any>) => {
                mergeDynamicOptions(newOptions);
            })
        }
    }, [isTagMode, selectOptions, createTagOptions])

    setSelectElementElementVirtualRef(fieldRef, {
        setValue: (value: FieldValueType) => {
            setSelectExistingValue(value)
        }
    })


    mmReactUseEffect(() => {
        const currentValue = engine
            ? engine.getFieldValue(name)
            : defaultValue

        setSelectExistingValue(currentValue)
    }, [engine, name, defaultValue])

    const processedSelectedValue = mmReactUseMemo(() => {
        if (
            selectedValue === undefined ||
            selectedValue === null ||
            selectedValue === ""
        ) {
            return multiple ? [] : null
        }

        if (multiple) {
            const valuesArray = Array.isArray(selectedValue) ? selectedValue : [selectedValue]

            return selectOptions.filter(opt =>
                valuesArray.some(item =>
                    String(item) === String(opt.value)
                )
            )
        }

        return selectOptions.find(opt =>
            String(opt.value) === String(selectedValue)
        ) ?? null
    }, [selectedValue, multiple, selectOptions])

    const processValueChange = mmReactUseCallback((
        newValue: SingleValue<any> | MultiValue<any>
    ) => {
        let processedValue: any = "";
        let rawSelection: any = null;

        if (multiple) {
            const arr = newValue as MultiValue<any>;
            processedValue = arr.map(item => item.value);
            rawSelection = arr.map(item => item.raw);
        } else {
            const single = newValue as SingleValue<any>;
            processedValue = single ? single.value : "";
            rawSelection = single ? single.raw : null;
        }

        setSelectedValue(processedValue)

        const event = {
            target: {name, value: processedValue} as HTMLSelectElement,
            currentTarget: {name, value: processedValue} as HTMLSelectElement,
            raw: rawSelection,
        } as unknown as MMReactChangeEvent<HTMLSelectElement>;

        handleChange(event);
    }, [name, multiple, handleChange])

    const onValueChange = mmReactUseCallback((
        newValue: SingleValue<any> | MultiValue<any>
    ) => {
        processValueChange(newValue)
    }, [processValueChange])

    const mergeDynamicOptions = mmReactUseCallback((newOptions: Array<any>) => {
        if (!newOptions || newOptions.length === 0) {
            return
        }

        setDynamicOptions(prev => {
            const uniqueMap = new Map<string, Record<string, MixType>>()

            for (const item of prev) {
                if (item && item[valueKey] !== undefined) {
                    uniqueMap.set(String(item[valueKey]), item)
                }
            }

            for (const item of newOptions) {
                if (item && item[valueKey] !== undefined) {
                    uniqueMap.set(String(item[valueKey]), item)
                }
            }

            return Array.from(uniqueMap.values())
        })
    }, [valueKey])

    const onInputChange = mmReactUseCallback((inputValue: string) => {
        setSearchText(inputValue);
        const trimmed = inputValue.trim();

        if (loadNewItem && !isLoading && trimmed !== '') {
            const refinedSearchText = trimmed.toLowerCase();

            const willCall = !selectOptions.some((item: any) =>
                String(item?.label ?? "")
                    .toLowerCase()
                    .includes(refinedSearchText)
            );

            if (!willCall) {
                return
            }

            loadNewItem(trimmed, (isLoading: boolean) => {
                setLoading(isLoading);
            }, (newOptions: Array<any>) => {
                mergeDynamicOptions(newOptions);
                setLoading(false)
            }, defaultValue)
        }

    }, [isLoading, loadNewItem, selectOptions, mergeDynamicOptions, defaultValue])

    const getNoOptionsContent = mmReactUseCallback(() => {
        if (isTagMode) {
            return null
        }
        if (createNewItem) {
            return (
                <div className={"w-full cursor-pointer"} onClick={() => {
                    createNewItem(searchText, (newOptions: Array<any>) => {
                        mergeDynamicOptions(newOptions);
                    })
                }}>{emptyOptionContent}</div>
            )
        }
        return emptyOptionContent;
    }, [searchText, emptyOptionContent, createNewItem, isTagMode, mergeDynamicOptions])


    const createNewTagModeSelectItem = mmReactUseCallback((event: any) => {
        if (!isTagMode) {
            return
        }
        if (event.key === 'Enter' || event.key === ',') {
            const trimmedSearch = searchText.trim();
            if (trimmedSearch && createNewItem) {
                event.preventDefault();
                createNewItem(trimmedSearch, (newOptions: Array<any>) => {
                    mergeDynamicOptions(newOptions)

                    const formattedNewOptions = newOptions.map(item => ({
                        value: item[valueKey],
                        label: customOption ? customOption(item, labelKey, valueKey, options) : String(item[labelKey]),
                        raw: item
                    }));

                    if (reactSelectRef.current) {
                        if (multiple) {
                            const currentSelection = reactSelectRef.current.getValue() || [];
                            const newSelection = [
                                ...currentSelection,
                                ...formattedNewOptions.filter(newItem =>
                                    !currentSelection.some((currentItem: any) =>
                                        String(currentItem.value) === String(newItem.value)
                                    )
                                )
                            ];

                            processValueChange(newSelection);
                        } else {
                            if (formattedNewOptions.length > 0) {
                                processValueChange(formattedNewOptions[0]);
                            }
                        }
                    }

                    setSearchText('');
                });
            }
        }
    }, [isTagMode, searchText, createNewItem, multiple, valueKey, labelKey, customOption, options, mergeDynamicOptions, processValueChange])

    const handleKeyDown = mmReactUseCallback((event: any) => {
        createNewTagModeSelectItem(event)
    }, [createNewTagModeSelectItem])

    // Bulk paste is independent of the existing keyboard tag creation.
    const isBulkPastingRef = mmReactUseRef<boolean>(false)

    const handleTagModePaste = mmReactUseCallback(async (event: any) => {
        if (!isTagMode || !multiple || !createNewItem) {
            return
        }

        const text = event.clipboardData?.getData('text/plain')
        if (!text || !/[\r\n,;\t]/.test(text)) {
            return
        }

        const values = Array.from(new Set<string>(
            (text as string)
                .split(/[\r\n,;\t]+/)
                .map(item => item.trim())
                .filter(Boolean)
        ))

        if (!values.length) {
            return
        }

        event.preventDefault()

        if (isBulkPastingRef.current) {
            return
        }

        isBulkPastingRef.current = true
        setSearchText('')

        const newItems: Array<any> = []
        const pastedOptions = new Map<string, any>()
        const availableOptions = new Map<string, any>(
            selectOptions.map(item => [String(item.value), item])
        )

        try {
            for (const value of values) {
                const existing = availableOptions.get(value)
                if (existing) {
                    pastedOptions.set(value, existing)
                    continue
                }

                const items = await new Promise<Array<any>>((resolve, reject) => {
                    try {
                        createNewItem(value, (newOptions: Array<any>) => {
                            resolve(Array.isArray(newOptions) ? newOptions : [])
                        })
                    } catch (error) {
                        reject(error)
                    }
                })

                for (const item of items) {
                    if (!item || item[valueKey] === undefined || item[valueKey] === null) {
                        continue
                    }

                    const key = String(item[valueKey])
                    const formatted = availableOptions.get(key) ?? {
                        value: item[valueKey],
                        label: customOption ? customOption(item, labelKey, valueKey, options) : String(item[labelKey]),
                        raw: item
                    }

                    if (!availableOptions.has(key)) {
                        newItems.push(item)
                        availableOptions.set(key, formatted)
                    }

                    pastedOptions.set(key, formatted)
                }
            }
        } catch (error) {
            console.error('Failed to create pasted select tags', error)
        } finally {
            try {
                if (reactSelectRef.current && pastedOptions.size) {
                    mergeDynamicOptions(newItems)

                    const currentSelection = reactSelectRef.current.getValue() || []
                    const selection = new Map<string, any>(
                        currentSelection.map((item: any) => [String(item.value), item])
                    )
                    const previousSize = selection.size

                    for (const [key, item] of pastedOptions) {
                        if (!selection.has(key)) {
                            selection.set(key, item)
                        }
                    }

                    if (selection.size !== previousSize) {
                        processValueChange(Array.from(selection.values()))
                    }
                }
            } finally {
                isBulkPastingRef.current = false
            }
        }
    }, [isTagMode, multiple, createNewItem, selectOptions, valueKey, labelKey, customOption, options, mergeDynamicOptions, processValueChange])

    const filterOption = mmReactUseCallback((option: any, inputValue: string) => {
        const searchValue = inputValue.trim().toLocaleLowerCase()

        if (!searchValue) {
            return true
        }

        if (!searchKeys || searchKeys.length === 0) {
            return String(option.label ?? "")
                .toLocaleLowerCase()
                .includes(searchValue)
        }

        const raw = option.data?.raw

        return searchKeys.some(key => {
            const value = raw?.[key]

            if (
                value === undefined ||
                value === null
            ) {
                return false
            }

            return String(value)
                .toLocaleLowerCase()
                .includes(searchValue)
        })
    }, [searchKeys])

    return (
        <DefaultInputFrame
            label={label}
            labelNext={labelNext}
            required={required}
            errorText={errorText}
            hintsText={hintsText}
            isError={isError}
            className={className}
            id={id}
            {...gridItemProps}
            element={(labelId: string) => {
                const selectElement = (
                    <Select
                        menuPosition="fixed"
                        menuPlacement="auto"
                        menuShouldScrollIntoView={false}
                        ref={reactSelectRef}
                        id={labelId}
                        isMulti={multiple}
                        isClearable={showClear}
                        isLoading={isLoading}
                        isSearchable={isSearchable}
                        placeholder={placeholder ? placeholder : _t("Select an option")}

                        filterOption={filterOption}
                        inputValue={searchText}

                        value={processedSelectedValue}
                        options={selectOptions}
                        onChange={onValueChange}
                        onInputChange={onInputChange}
                        onKeyDown={handleKeyDown}
                        noOptionsMessage={getNoOptionsContent}
                        components={{DropdownIndicator, ClearIndicator, MultiValueRemove, LoadingMessage}}
                        unstyled={true}
                        classNames={{
                            container: ({isFocused}) => mergeWind(
                                "relative",
                                isFocused && "z-[100]"
                            ),
                            control: ({isFocused}) => mergeWind(
                                "flex min-h-8 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
                                isFocused && "border-muted-foreground/40 shadow-sm outline-none ring-0",
                                isError && "border-danger focus-within:ring-danger border-danger"
                            ),
                            valueContainer: () => "flex flex-wrap items-center gap-1.5",
                            placeholder: () => "text-muted-foreground text-sm",
                            input: () => "text-foreground text-sm outline-none",
                            singleValue: () => "text-foreground text-sm",
                            multiValue: () => "flex items-center gap-1 rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground",
                            multiValueLabel: () => "truncate max-w-[100px]",
                            indicatorsContainer: () => "flex items-center gap-1 ml-auto text-muted-foreground",
                            menu: () => "mt-2 relative z-[110] min-w-[8rem] overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md animate-in fade-in-80 zoom-in-95 data-[side=bottom]:slide-in-from-top-2",
                            menuList: () => "p-1 max-h-72 overflow-y-auto overscroll-contain",
                            option: ({isSelected, isFocused}) => mergeWind(
                                "relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
                                isFocused && "bg-accent text-accent-foreground cursor-pointer",
                                isSelected && "bg-accent text-accent-foreground font-medium"
                            ),
                            noOptionsMessage: () => "text-sm text-muted-foreground text-center py-2",
                            loadingMessage: () => "text-sm text-muted-foreground text-center py-2"
                        }}
                        styles={{
                            control: (base) => ({
                                ...base,
                                minHeight: '2rem',
                            }),
                        }}
                    />
                )

                if (isTagMode && multiple && createNewItem) {
                    return (
                        <div style={{display: 'contents'}} onPasteCapture={handleTagModePaste}>
                            {selectElement}
                        </div>
                    )
                }

                return selectElement
            }}/>
    )
}


const DropdownIndicator = (props: any) => (
    <components.DropdownIndicator {...props}>
        <ChevronDownIcon className="h-4 w-4 opacity-50"/>
    </components.DropdownIndicator>
)


const ClearIndicator = (props: any) => (
    <components.ClearIndicator {...props}>
        <XIcon className="h-3 w-3 opacity-50 hover:opacity-100 transition-opacity"/>
    </components.ClearIndicator>
)


const MultiValueRemove = (props: any) => (
    <components.MultiValueRemove {...props}>
        <XIcon className="h-3 w-3 text-muted-foreground hover:text-foreground"/>
    </components.MultiValueRemove>
)


const LoadingMessage = (props: any) => {
    return (
        <components.LoadingMessage {...props}>
            <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                <Loader size={"sm"} speed={1} icon={LoaderIcon}/>
                <span>{_t("Loading...")}</span>
            </div>
        </components.LoadingMessage>
    )
}
