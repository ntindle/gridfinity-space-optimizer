/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BinDetails from './BinDetails';
import type { Bin } from '@/types';

const bin: Bin = {
  id: 'b1',
  x: 0,
  y: 0,
  width: 84,
  depth: 42,
  height: 3,
  label: 'Screws',
};

const renderDetails = (overrides: Partial<ComponentProps<typeof BinDetails>> = {}) => {
  const props = {
    bin,
    step: 21,
    maxHeight: 20,
    useMm: true,
    dividerCount: 0,
    canResize: () => true,
    onChange: vi.fn(),
    onRotate: vi.fn(),
    onDuplicate: vi.fn(),
    onDelete: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<BinDetails {...props} />);
  return props;
};

describe('BinDetails divider positions', () => {
  it('hides divider positions when dividers are off', () => {
    renderDetails({ dividerCount: 0 });
    expect(screen.queryByText('Divider positions')).toBeNull();
  });

  it('shows one stepper per divider at the even positions', () => {
    renderDetails({ dividerCount: 2 });
    expect(screen.getByText('Divider positions')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Divider 1' })).toHaveTextContent('33%');
    expect(screen.getByRole('group', { name: 'Divider 2' })).toHaveTextContent('67%');
  });

  it('moves a divider by five percent per step', async () => {
    const user = userEvent.setup();
    const props = renderDetails({ dividerCount: 1 });
    await user.click(
      screen.getByRole('button', { name: 'Divider 1 away from the label-tab edge' })
    );
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, dividerPositions: [0.55] });
    await user.click(
      screen.getByRole('button', { name: 'Divider 1 toward the label-tab edge' })
    );
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, dividerPositions: [0.45] });
  });

  it('keeps dividers apart and inside the bin', async () => {
    const user = userEvent.setup();
    const props = renderDetails({
      dividerCount: 2,
      bin: { ...bin, dividerPositions: [0.5, 0.55] },
    });
    expect(
      screen.getByRole('button', { name: 'Divider 1 away from the label-tab edge' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Divider 2 toward the label-tab edge' })
    ).toBeDisabled();
    await user.click(
      screen.getByRole('button', { name: 'Divider 1 toward the label-tab edge' })
    );
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, dividerPositions: [0.45, 0.55] });
  });

  it('measures tall bins from the left edge in the preview', async () => {
    const user = userEvent.setup();
    const tallBin: Bin = { ...bin, width: 42, depth: 84 };
    const props = renderDetails({ dividerCount: 1, bin: tallBin });
    expect(
      screen.getByText("Measured across the bin's short side, from the left edge in the preview.")
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Divider 1 away from the left edge in the preview' })
    );
    expect(props.onChange).toHaveBeenCalledWith({ ...tallBin, dividerPositions: [0.55] });
    await user.click(
      screen.getByRole('button', { name: 'Divider 1 toward the left edge in the preview' })
    );
    expect(props.onChange).toHaveBeenCalledWith({ ...tallBin, dividerPositions: [0.45] });
  });
});

describe('BinDetails holder', () => {
  it('sets and clears the holder from the select', async () => {
    const user = userEvent.setup();
    const props = renderDetails();
    await user.selectOptions(screen.getByLabelText('Holder'), 'aa');
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, holder: 'aa' });
    await user.selectOptions(screen.getByLabelText('Holder'), '');
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, holder: undefined });
  });

  it('shows the pocket count for a fitting holder and hides divider positions', () => {
    renderDetails({ dividerCount: 1, bin: { ...bin, holder: 'aa' } });
    expect(screen.getByText(/4 × 2 pockets print inside this bin/)).toBeInTheDocument();
    expect(screen.queryByText('Divider positions')).toBeNull();
  });

  it('warns when the holder needs a larger bin', () => {
    renderDetails({ bin: { ...bin, width: 21, depth: 21, holder: '21700' } });
    expect(screen.getByText(/needs a larger bin/)).toBeInTheDocument();
  });

  it('disables the holder select in vase mode with the reason', () => {
    renderDetails({ vaseMode: true, bin: { ...bin, holder: 'aa' } });
    expect(screen.getByLabelText('Holder')).toBeDisabled();
    expect(screen.getByText(/Not used with vase-mode bins/)).toBeInTheDocument();
  });
});

describe('BinDetails foam pocket depth', () => {
  it('hides the foam pocket depth stepper when the foam sheet is off', () => {
    renderDetails();
    expect(screen.queryByRole('group', { name: 'Foam pocket depth' })).toBeNull();
  });

  it('shows the default depth for a 3u bin when the foam sheet is on', () => {
    renderDetails({ foamSheet: true, foamThickness: 25 });
    expect(screen.getByRole('group', { name: 'Foam pocket depth' })).toHaveTextContent('25 mm');
  });

  it('steps the pocket depth by 5 mm per click', async () => {
    const user = userEvent.setup();
    const props = renderDetails({ foamSheet: true, foamThickness: 25 });
    await user.click(screen.getByRole('button', { name: 'Deeper foam pocket' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, foamPocketDepthMm: 30 });
    await user.click(screen.getByRole('button', { name: 'Shallower foam pocket' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, foamPocketDepthMm: 20 });
  });

  it('stops at the 5 mm and 150 mm bounds', () => {
    renderDetails({ foamSheet: true, foamThickness: 25, bin: { ...bin, foamPocketDepthMm: 5 } });
    expect(screen.getByRole('button', { name: 'Shallower foam pocket' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Deeper foam pocket' })).toBeEnabled();
  });

  it('disables deepening at the 150 mm maximum', () => {
    renderDetails({ foamSheet: true, foamThickness: 25, bin: { ...bin, foamPocketDepthMm: 150 } });
    expect(screen.getByRole('button', { name: 'Deeper foam pocket' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Shallower foam pocket' })).toBeEnabled();
  });

  it('calls a pocket shallower than the sheet a partial cut', () => {
    renderDetails({ foamSheet: true, foamThickness: 25, bin: { ...bin, foamPocketDepthMm: 10 } });
    expect(screen.getByText(/partial cut/)).toBeInTheDocument();
  });

  it('calls a pocket matching the sheet a cut through one sheet', () => {
    renderDetails({ foamSheet: true, foamThickness: 25 });
    expect(screen.getByText(/cut through one sheet/)).toBeInTheDocument();
  });

  it('calls a pocket deeper than the sheet glued layers', () => {
    renderDetails({ foamSheet: true, foamThickness: 25, bin: { ...bin, foamPocketDepthMm: 60 } });
    expect(screen.getByText(/glue layers of foam together/)).toBeInTheDocument();
  });
});

describe('BinDetails stacked bin', () => {
  it('starts off and adds a 2u stacked bin on the first step up', async () => {
    const user = userEvent.setup();
    const props = renderDetails();
    expect(screen.getByRole('group', { name: 'Stacked bin' })).toHaveTextContent('Off');
    expect(screen.getByRole('button', { name: 'Lower stacked bin' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Taller stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, stackedHeight: 2 });
  });

  it('steps the stacked height and turns off below 2u', async () => {
    const user = userEvent.setup();
    const props = renderDetails({ bin: { ...bin, stackedHeight: 3 } });
    expect(screen.getByRole('group', { name: 'Stacked bin' })).toHaveTextContent('3u');
    await user.click(screen.getByRole('button', { name: 'Taller stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, stackedHeight: 4 });
    await user.click(screen.getByRole('button', { name: 'Lower stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, stackedHeight: 2 });
  });

  it('turns the stacked bin off from 2u and stops at 20u', async () => {
    const user = userEvent.setup();
    const props = renderDetails({ bin: { ...bin, stackedHeight: 2 } });
    await user.click(screen.getByRole('button', { name: 'Lower stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, stackedHeight: undefined });
  });

  it('disables raising at the 20u maximum', () => {
    renderDetails({ bin: { ...bin, stackedHeight: 20 } });
    expect(screen.getByRole('button', { name: 'Taller stacked bin' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lower stacked bin' })).toBeEnabled();
  });

  it('shows the combined stacked height on the baseplate', () => {
    renderDetails({ bin: { ...bin, stackedHeight: 2 } });
    expect(screen.getByText(/Together they stand 43\.6 mm tall on the baseplate/)).toBeInTheDocument();
  });

  it('includes the floored baseplate slab in the combined stacked height', () => {
    renderDetails({ bin: { ...bin, stackedHeight: 2 }, baseplateHeightMm: 7.5 });
    expect(screen.getByText(/Together they stand 46\.1 mm tall on the baseplate/)).toBeInTheDocument();
  });

  it('shows the combined stacked height in inches when inches are selected', () => {
    renderDetails({ bin: { ...bin, stackedHeight: 2 }, useMm: false });
    expect(screen.getByText(/Together they stand 1\.71 in tall on the baseplate/)).toBeInTheDocument();
  });

  it('sets and clears the stacked bin contents', async () => {
    const user = userEvent.setup();
    const props = renderDetails({ bin: { ...bin, stackedHeight: 2 } });
    const input = screen.getByLabelText('Stacked bin contents');
    await user.type(input, 'Nails');
    await user.tab();
    expect(props.onChange).toHaveBeenCalledWith({ ...bin, stackedHeight: 2, stackedLabel: 'Nails' });
  });

  it('hides the stacked contents field while the stacked bin is off', () => {
    renderDetails();
    expect(screen.queryByLabelText('Stacked bin contents')).toBeNull();
  });

  it('disables the stacked bin stepper with label tabs on and says why', () => {
    renderDetails({ labelTabs: true, bin: { ...bin, stackedHeight: 2 } });
    expect(screen.getByRole('button', { name: 'Taller stacked bin' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lower stacked bin' })).toBeDisabled();
    expect(screen.getByText(/Not used with label tabs/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Stacked bin contents')).toBeNull();
  });

  it('hides the third stacked bin until a stacked bin is set', () => {
    renderDetails();
    expect(screen.queryByRole('group', { name: 'Third stacked bin' })).toBeNull();
    expect(screen.queryByLabelText('Third stacked bin contents')).toBeNull();
  });

  it('adds, steps, and removes a third stacked bin', async () => {
    const user = userEvent.setup();
    const base = { ...bin, stackedHeight: 3 };
    const props = renderDetails({ bin: base });
    expect(screen.getByRole('group', { name: 'Third stacked bin' })).toHaveTextContent('Off');
    await user.click(screen.getByRole('button', { name: 'Taller third stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedThirdHeight: 2 });
  });

  it('steps the third height, sets its contents, and turns it off below 2u', async () => {
    const user = userEvent.setup();
    const base = { ...bin, stackedHeight: 3, stackedThirdHeight: 2 };
    const props = renderDetails({ bin: base });
    expect(screen.getByRole('group', { name: 'Third stacked bin' })).toHaveTextContent('2u');
    await user.click(screen.getByRole('button', { name: 'Taller third stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedThirdHeight: 3 });
    await user.click(screen.getByRole('button', { name: 'Lower third stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({
      ...base,
      stackedThirdHeight: undefined,
      stackedThirdLabel: undefined,
      stackedFourthHeight: undefined,
      stackedFourthLabel: undefined,
      stackedThirdColumns: undefined,
      stackedThirdRows: undefined,
      stackedThirdOffsetX: undefined,
      stackedThirdOffsetY: undefined,
      stackedFourthColumns: undefined,
      stackedFourthRows: undefined,
      stackedFourthOffsetX: undefined,
      stackedFourthOffsetY: undefined,
    });
    const input = screen.getByLabelText('Third stacked bin contents');
    await user.type(input, 'Bolts');
    await user.tab();
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedThirdLabel: 'Bolts' });
  });

  it('clears the third layer when the stacked bin is removed', async () => {
    const user = userEvent.setup();
    const base = { ...bin, stackedHeight: 2, stackedThirdHeight: 2, stackedThirdLabel: 'Bolts' };
    const props = renderDetails({ bin: base });
    await user.click(screen.getByRole('button', { name: 'Lower stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({
      ...base,
      stackedHeight: undefined,
      stackedThirdHeight: undefined,
      stackedThirdLabel: undefined,
    });
  });

  it('hides the fourth stacked bin until a third layer is set', () => {
    renderDetails({ bin: { ...bin, stackedHeight: 3 } });
    expect(screen.queryByRole('group', { name: 'Fourth stacked bin' })).toBeNull();
    expect(screen.queryByLabelText('Fourth stacked bin contents')).toBeNull();
    cleanup();
    renderDetails();
    expect(screen.queryByRole('group', { name: 'Fourth stacked bin' })).toBeNull();
  });

  it('adds, steps, and removes a fourth stacked bin', async () => {
    const user = userEvent.setup();
    const base = { ...bin, stackedHeight: 3, stackedThirdHeight: 2 };
    const props = renderDetails({ bin: base });
    expect(screen.getByRole('group', { name: 'Fourth stacked bin' })).toHaveTextContent('Off');
    await user.click(screen.getByRole('button', { name: 'Taller fourth stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedFourthHeight: 2 });
    cleanup();
    const withFourth = { ...base, stackedFourthHeight: 2 };
    const props2 = renderDetails({ bin: withFourth });
    expect(screen.getByRole('group', { name: 'Fourth stacked bin' })).toHaveTextContent('2u');
    await user.click(screen.getByRole('button', { name: 'Taller fourth stacked bin' }));
    expect(props2.onChange).toHaveBeenCalledWith({ ...withFourth, stackedFourthHeight: 3 });
    await user.click(screen.getByRole('button', { name: 'Lower fourth stacked bin' }));
    expect(props2.onChange).toHaveBeenCalledWith({
      ...withFourth,
      stackedFourthHeight: undefined,
      stackedFourthLabel: undefined,
      stackedFourthColumns: undefined,
      stackedFourthRows: undefined,
      stackedFourthOffsetX: undefined,
      stackedFourthOffsetY: undefined,
    });
    const input = screen.getByLabelText('Fourth stacked bin contents');
    await user.type(input, 'Washers');
    await user.tab();
    expect(props2.onChange).toHaveBeenCalledWith({ ...withFourth, stackedFourthLabel: 'Washers' });
  });

  it('clears the fourth layer when the third or stacked bin is removed', async () => {
    const user = userEvent.setup();
    const base = {
      ...bin,
      stackedHeight: 2,
      stackedThirdHeight: 2,
      stackedThirdLabel: 'Bolts',
      stackedFourthHeight: 2,
      stackedFourthLabel: 'Washers',
    };
    const props = renderDetails({ bin: base });
    await user.click(screen.getByRole('button', { name: 'Lower third stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({
      ...base,
      stackedThirdHeight: undefined,
      stackedThirdLabel: undefined,
      stackedFourthHeight: undefined,
      stackedFourthLabel: undefined,
      stackedThirdColumns: undefined,
      stackedThirdRows: undefined,
      stackedThirdOffsetX: undefined,
      stackedThirdOffsetY: undefined,
      stackedFourthColumns: undefined,
      stackedFourthRows: undefined,
      stackedFourthOffsetX: undefined,
      stackedFourthOffsetY: undefined,
    });
    cleanup();
    const props2 = renderDetails({ bin: base });
    await user.click(screen.getByRole('button', { name: 'Lower stacked bin' }));
    const calls = (props2.onChange as unknown as { mock: { calls: [Bin][] } }).mock.calls;
    const next = calls[calls.length - 1][0];
    expect(next.stackedHeight).toBeUndefined();
    expect(next.stackedThirdHeight).toBeUndefined();
    expect(next.stackedFourthHeight).toBeUndefined();
    expect(next.stackedFourthLabel).toBeUndefined();
  });

  it('hides the fifth stacked bin until a fourth layer is set or while stacking is blocked', () => {
    renderDetails({ bin: { ...bin, stackedHeight: 3, stackedThirdHeight: 2 } });
    expect(screen.queryByRole('group', { name: 'Fifth stacked bin' })).toBeNull();
    expect(screen.queryByLabelText('Fifth stacked bin contents')).toBeNull();
    cleanup();
    const base = {
      ...bin,
      stackedHeight: 3,
      stackedThirdHeight: 2,
      stackedFourthHeight: 2,
      stackedFifthHeight: 2,
    };
    renderDetails({ labelTabs: true, bin: base });
    expect(screen.queryByRole('group', { name: 'Fifth stacked bin' })).toBeNull();
    cleanup();
    renderDetails({ scoop: true, bin: base });
    expect(screen.queryByRole('group', { name: 'Fifth stacked bin' })).toBeNull();
  });

  it('adds, steps, and removes a fifth stacked bin', async () => {
    const user = userEvent.setup();
    const base = { ...bin, stackedHeight: 3, stackedThirdHeight: 2, stackedFourthHeight: 2 };
    const props = renderDetails({ bin: base });
    expect(screen.getByRole('group', { name: 'Fifth stacked bin' })).toHaveTextContent('Off');
    await user.click(screen.getByRole('button', { name: 'Taller fifth stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedFifthHeight: 2 });
    cleanup();
    const withFifth = { ...base, stackedFifthHeight: 2 };
    const props2 = renderDetails({ bin: withFifth });
    expect(screen.getByRole('group', { name: 'Fifth stacked bin' })).toHaveTextContent('2u');
    await user.click(screen.getByRole('button', { name: 'Taller fifth stacked bin' }));
    expect(props2.onChange).toHaveBeenCalledWith({ ...withFifth, stackedFifthHeight: 3 });
    await user.click(screen.getByRole('button', { name: 'Lower fifth stacked bin' }));
    expect(props2.onChange).toHaveBeenCalledWith({
      ...withFifth,
      stackedFifthHeight: undefined,
      stackedFifthLabel: undefined,
      stackedFifthColumns: undefined,
      stackedFifthRows: undefined,
      stackedFifthOffsetX: undefined,
      stackedFifthOffsetY: undefined,
    });
    const input = screen.getByLabelText('Fifth stacked bin contents');
    await user.type(input, 'Pins');
    await user.tab();
    expect(props2.onChange).toHaveBeenCalledWith({ ...withFifth, stackedFifthLabel: 'Pins' });
  });

  it('clears the fifth layer when the fourth, third, or stacked bin is removed', async () => {
    const user = userEvent.setup();
    const base = {
      ...bin,
      stackedHeight: 2,
      stackedThirdHeight: 2,
      stackedFourthHeight: 2,
      stackedFourthLabel: 'Washers',
      stackedFifthHeight: 2,
      stackedFifthLabel: 'Pins',
    };
    const props = renderDetails({ bin: base });
    await user.click(screen.getByRole('button', { name: 'Lower fourth stacked bin' }));
    const calls = (props.onChange as unknown as { mock: { calls: [Bin][] } }).mock.calls;
    const next = calls[calls.length - 1][0];
    expect(next.stackedFourthHeight).toBeUndefined();
    expect(next.stackedFifthHeight).toBeUndefined();
    expect(next.stackedFifthLabel).toBeUndefined();
    cleanup();
    const props2 = renderDetails({ bin: base });
    await user.click(screen.getByRole('button', { name: 'Lower third stacked bin' }));
    const calls2 = (props2.onChange as unknown as { mock: { calls: [Bin][] } }).mock.calls;
    expect(calls2[calls2.length - 1][0].stackedFifthHeight).toBeUndefined();
    cleanup();
    const props3 = renderDetails({ bin: base });
    await user.click(screen.getByRole('button', { name: 'Lower stacked bin' }));
    const calls3 = (props3.onChange as unknown as { mock: { calls: [Bin][] } }).mock.calls;
    expect(calls3[calls3.length - 1][0].stackedFifthHeight).toBeUndefined();
    expect(calls3[calls3.length - 1][0].stackedFifthLabel).toBeUndefined();
  });

  it('shows the combined five-layer height on the baseplate', () => {
    renderDetails({
      bin: {
        ...bin,
        stackedHeight: 3,
        stackedThirdHeight: 2,
        stackedFourthHeight: 4,
        stackedFifthHeight: 2,
      },
    });
    expect(screen.getByText(/Together they stand 106\.6 mm tall on the baseplate/)).toBeInTheDocument();
  });

  it('steps the fifth footprint within the fourth footprint only with a fifth layer', async () => {
    const user = userEvent.setup();
    const noFifth = {
      ...bin,
      width: 210,
      depth: 210,
      stackedHeight: 2,
      stackedThirdHeight: 2,
      stackedFourthHeight: 2,
      stackedColumns: 4,
      stackedRows: 4,
      stackedThirdColumns: 3,
      stackedThirdRows: 3,
      stackedFourthColumns: 2,
      stackedFourthRows: 2,
    };
    renderDetails({ bin: noFifth, step: 42 });
    expect(screen.queryByRole('group', { name: 'Fifth stacked width' })).toBeNull();
    cleanup();
    const base = { ...noFifth, stackedFifthHeight: 2, stackedFifthColumns: 1, stackedFifthRows: 1, stackedFifthOffsetX: 1, stackedFifthOffsetY: 1 };
    const props = renderDetails({ bin: base, step: 42 });
    expect(screen.getByRole('group', { name: 'Fifth stacked width' })).toHaveTextContent('1');
    expect(screen.getByRole('group', { name: 'Fifth stacked offset across' })).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'Move fifth stacked bin right' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Move fifth stacked bin left' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedFifthOffsetX: undefined });
    await user.click(screen.getByRole('button', { name: 'Wider fifth stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({
      ...base,
      stackedFifthColumns: undefined,
      stackedFifthOffsetX: undefined,
    });
    expect(screen.getByText(/smaller fifth bin/)).toBeInTheDocument();
  });

  it('shows the combined four-layer height on the baseplate', () => {
    renderDetails({
      bin: { ...bin, stackedHeight: 3, stackedThirdHeight: 2, stackedFourthHeight: 4 },
    });
    expect(screen.getByText(/Together they stand 92\.6 mm tall on the baseplate/)).toBeInTheDocument();
  });

  it('hides the fourth stacked bin while label tabs or scoop are on', () => {
    const base = { ...bin, stackedHeight: 3, stackedThirdHeight: 2, stackedFourthHeight: 2 };
    renderDetails({ labelTabs: true, bin: base });
    expect(screen.queryByRole('group', { name: 'Fourth stacked bin' })).toBeNull();
    cleanup();
    renderDetails({ scoop: true, bin: base });
    expect(screen.queryByRole('group', { name: 'Fourth stacked bin' })).toBeNull();
  });

  it('steps the fourth footprint within the third footprint only with a fourth layer', async () => {
    const user = userEvent.setup();
    const noFourth = {
      ...bin,
      width: 168,
      depth: 168,
      stackedHeight: 2,
      stackedThirdHeight: 2,
      stackedColumns: 3,
      stackedRows: 3,
      stackedThirdColumns: 2,
      stackedThirdRows: 2,
    };
    renderDetails({ bin: noFourth, step: 42 });
    expect(screen.queryByRole('group', { name: 'Fourth stacked width' })).toBeNull();
    cleanup();
    const base = { ...noFourth, stackedFourthHeight: 2 };
    const props = renderDetails({ bin: base, step: 42 });
    expect(screen.getByRole('group', { name: 'Fourth stacked width' })).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: 'Wider fourth stacked bin' })).toBeDisabled();
    expect(screen.queryByRole('group', { name: 'Fourth stacked offset across' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Narrower fourth stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedFourthColumns: 1 });
    await user.click(screen.getByRole('button', { name: 'Shallower fourth stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedFourthRows: 1 });
  });

  it('steps the fourth offset and clamps it when the fourth footprint grows', async () => {
    const user = userEvent.setup();
    const base = {
      ...bin,
      width: 168,
      depth: 168,
      stackedHeight: 2,
      stackedThirdHeight: 2,
      stackedFourthHeight: 2,
      stackedColumns: 3,
      stackedRows: 3,
      stackedThirdColumns: 2,
      stackedThirdRows: 2,
      stackedFourthColumns: 1,
      stackedFourthRows: 1,
      stackedFourthOffsetX: 1,
      stackedFourthOffsetY: 1,
    };
    const props = renderDetails({ bin: base, step: 42 });
    expect(screen.getByRole('group', { name: 'Fourth stacked offset across' })).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'Move fourth stacked bin right' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move fourth stacked bin down' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Move fourth stacked bin left' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedFourthOffsetX: undefined });
    await user.click(screen.getByRole('button', { name: 'Wider fourth stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({
      ...base,
      stackedFourthColumns: undefined,
      stackedFourthOffsetX: undefined,
    });
    expect(screen.getByText(/smaller fourth bin/)).toBeInTheDocument();
  });

  it('shows the combined three-layer height on the baseplate', () => {
    renderDetails({ bin: { ...bin, stackedHeight: 3, stackedThirdHeight: 2 } });
    expect(screen.getByText(/Together they stand 64\.6 mm tall on the baseplate/)).toBeInTheDocument();
  });

  it('hides the third stacked bin while label tabs or scoop are on', () => {
    const base = { ...bin, stackedHeight: 3, stackedThirdHeight: 2 };
    renderDetails({ labelTabs: true, bin: base });
    expect(screen.queryByRole('group', { name: 'Third stacked bin' })).toBeNull();
    cleanup();
    renderDetails({ scoop: true, bin: base });
    expect(screen.queryByRole('group', { name: 'Third stacked bin' })).toBeNull();
  });


  it('steps the stacked footprint within the base footprint', async () => {
    const user = userEvent.setup();
    const base = { ...bin, width: 126, depth: 84, stackedHeight: 2 };
    const props = renderDetails({ bin: base, step: 42 });
    expect(screen.getByRole('group', { name: 'Stacked width' })).toHaveTextContent('3');
    expect(screen.getByRole('button', { name: 'Wider stacked bin' })).toBeDisabled();
    expect(screen.queryByRole('group', { name: 'Stacked offset across' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Narrower stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedColumns: 2 });
    await user.click(screen.getByRole('button', { name: 'Shallower stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedRows: 1 });
  });

  it('steps the stacked offset and clamps it when the footprint grows', async () => {
    const user = userEvent.setup();
    const base = {
      ...bin,
      width: 126,
      depth: 84,
      stackedHeight: 2,
      stackedColumns: 1,
      stackedRows: 1,
      stackedOffsetX: 2,
      stackedOffsetY: 1,
    };
    const props = renderDetails({ bin: base, step: 42 });
    expect(screen.getByRole('group', { name: 'Stacked offset across' })).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: 'Move stacked bin right' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move stacked bin down' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Move stacked bin left' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedOffsetX: 1 });
    await user.click(screen.getByRole('button', { name: 'Wider stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({
      ...base,
      stackedColumns: 2,
      stackedOffsetX: 1,
    });
    expect(screen.getByText(/can slide/)).toBeInTheDocument();
  });

  it('hides footprint steppers for a one-cell axis and while stacking is blocked', () => {
    const base = { ...bin, width: 84, depth: 42, stackedHeight: 2, stackedColumns: 1, stackedOffsetX: 1 };
    renderDetails({ bin: base, step: 42 });
    expect(screen.getByRole('group', { name: 'Stacked width' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Stacked depth' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Stacked offset down' })).toBeNull();
    cleanup();
    renderDetails({ bin: base, step: 42, labelTabs: true });
    expect(screen.queryByRole('group', { name: 'Stacked width' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Stacked offset across' })).toBeNull();
  });

  it('clears the footprint, offset, and third layer when the stacked bin is removed', async () => {
    const user = userEvent.setup();
    const base = {
      ...bin,
      width: 126,
      stackedHeight: 2,
      stackedThirdHeight: 2,
      stackedThirdLabel: 'Bolts',
      stackedColumns: 1,
      stackedOffsetX: 2,
    };
    const props = renderDetails({ bin: base, step: 42 });
    await user.click(screen.getByRole('button', { name: 'Lower stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({
      ...base,
      stackedHeight: undefined,
      stackedThirdHeight: undefined,
      stackedThirdLabel: undefined,
      stackedColumns: undefined,
      stackedRows: undefined,
      stackedOffsetX: undefined,
      stackedOffsetY: undefined,
      stackedThirdColumns: undefined,
      stackedThirdRows: undefined,
      stackedThirdOffsetX: undefined,
      stackedThirdOffsetY: undefined,
    });
  });

  it('steps the third footprint within the stacked footprint only with a third layer', async () => {
    const user = userEvent.setup();
    const noThird = { ...bin, width: 126, depth: 126, stackedHeight: 2 };
    renderDetails({ bin: noThird, step: 42 });
    expect(screen.queryByRole('group', { name: 'Third stacked width' })).toBeNull();
    cleanup();
    const base = { ...noThird, stackedThirdHeight: 2, stackedColumns: 2, stackedRows: 2 };
    const props = renderDetails({ bin: base, step: 42 });
    expect(screen.getByRole('group', { name: 'Third stacked width' })).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: 'Wider third stacked bin' })).toBeDisabled();
    expect(screen.queryByRole('group', { name: 'Third stacked offset across' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Narrower third stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedThirdColumns: 1 });
    await user.click(screen.getByRole('button', { name: 'Shallower third stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedThirdRows: 1 });
  });

  it('steps the third offset and clamps it when the third footprint grows', async () => {
    const user = userEvent.setup();
    const base = {
      ...bin,
      width: 126,
      depth: 126,
      stackedHeight: 2,
      stackedThirdHeight: 2,
      stackedColumns: 2,
      stackedRows: 2,
      stackedOffsetX: 1,
      stackedOffsetY: 1,
      stackedThirdColumns: 1,
      stackedThirdRows: 1,
      stackedThirdOffsetX: 1,
      stackedThirdOffsetY: 1,
    };
    const props = renderDetails({ bin: base, step: 42 });
    expect(screen.getByRole('group', { name: 'Third stacked offset across' })).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'Move third stacked bin right' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move third stacked bin down' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Move third stacked bin left' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...base, stackedThirdOffsetX: undefined });
    await user.click(screen.getByRole('button', { name: 'Wider third stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({
      ...base,
      stackedThirdColumns: undefined,
      stackedThirdOffsetX: undefined,
    });
    expect(screen.getByText(/smaller third bin/)).toBeInTheDocument();
  });

  it('clears the third footprint when the third layer is removed', async () => {
    const user = userEvent.setup();
    const base = {
      ...bin,
      width: 126,
      depth: 84,
      stackedHeight: 3,
      stackedThirdHeight: 2,
      stackedThirdLabel: 'Bolts',
      stackedColumns: 2,
      stackedThirdColumns: 1,
      stackedThirdOffsetX: 1,
    };
    const props = renderDetails({ bin: base, step: 42 });
    await user.click(screen.getByRole('button', { name: 'Lower third stacked bin' }));
    expect(props.onChange).toHaveBeenCalledWith({
      ...base,
      stackedThirdHeight: undefined,
      stackedThirdLabel: undefined,
      stackedFourthHeight: undefined,
      stackedFourthLabel: undefined,
      stackedThirdColumns: undefined,
      stackedThirdRows: undefined,
      stackedThirdOffsetX: undefined,
      stackedThirdOffsetY: undefined,
      stackedFourthColumns: undefined,
      stackedFourthRows: undefined,
      stackedFourthOffsetX: undefined,
      stackedFourthOffsetY: undefined,
    });
  });

  it('clamps the third footprint when the stacked bin shrinks', async () => {
    const user = userEvent.setup();
    const base = {
      ...bin,
      width: 126,
      depth: 42,
      stackedHeight: 2,
      stackedThirdHeight: 2,
      stackedColumns: 2,
      stackedThirdColumns: 1,
      stackedThirdOffsetX: 1,
    };
    const props = renderDetails({ bin: base, step: 42 });
    await user.click(screen.getByRole('button', { name: 'Narrower stacked bin' }));
    const calls = (props.onChange as unknown as { mock: { calls: [Bin][] } }).mock.calls;
    const next = calls[calls.length - 1][0];
    expect(next.stackedColumns).toBe(1);
    expect(next.stackedThirdColumns).toBeUndefined();
    expect(next.stackedThirdOffsetX).toBeUndefined();
  });

  it('clamps the stacked footprint when the base bin shrinks', async () => {
    const user = userEvent.setup();
    const base = {
      ...bin,
      width: 84,
      depth: 42,
      stackedHeight: 2,
      stackedColumns: 1,
      stackedOffsetX: 1,
    };
    const props = renderDetails({ bin: base, step: 42 });
    await user.click(screen.getByRole('button', { name: 'Narrower' }));
    const calls = (props.onChange as unknown as { mock: { calls: [Bin][] } }).mock.calls;
    const next = calls[calls.length - 1][0];
    expect(next.width).toBe(42);
    expect(next.stackedColumns).toBeUndefined();
    expect(next.stackedOffsetX).toBeUndefined();
  });

  it('disables the stacked bin stepper with scoop on and says why', () => {
    renderDetails({ scoop: true, bin: { ...bin, stackedHeight: 2 } });
    expect(screen.getByRole('button', { name: 'Taller stacked bin' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lower stacked bin' })).toBeDisabled();
    expect(screen.getByText(/Not used with scoop bins/)).toBeInTheDocument();
  });
});

describe('BinDetails rotate', () => {
  it('calls onRotate from the Rotate button beside Duplicate', async () => {
    const user = userEvent.setup();
    const props = renderDetails();
    await user.click(screen.getByRole('button', { name: 'Rotate' }));
    expect(props.onRotate).toHaveBeenCalledTimes(1);
  });
});
